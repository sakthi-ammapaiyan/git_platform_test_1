"""
Notifications Router – Push & In-App Notification Management
Includes FCM device token registration, removal on logout, notification history,
read/unread tracking, and booking linking.
"""
import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc

try:
    from database import get_db
    from models import Notification, NotificationType, User, UserRole, DeviceToken
    from auth_middleware import get_current_user
    from services.notification_service import (
        register_device_token, remove_device_token, create_notification
    )
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import Notification, NotificationType, User, UserRole, DeviceToken
    from fastapi_backend.auth_middleware import get_current_user
    from fastapi_backend.services.notification_service import (
        register_device_token, remove_device_token, create_notification
    )

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


# ── Schemas ───────────────────────────────────────────────────────────

class DeviceTokenRequest(BaseModel):
    device_token: str = Field(..., min_length=10, max_length=512)
    device_type: Optional[str] = Field("web", max_length=32)


class RemoveTokenRequest(BaseModel):
    device_token: str = Field(..., min_length=10, max_length=512)


class ManualNotificationCreate(BaseModel):
    user_id: uuid.UUID
    title: str
    body: str
    notification_type: str = "system"
    related_booking_id: Optional[uuid.UUID] = None
    data: Optional[dict] = None


# ── Device Token Endpoints ─────────────────────────────────────────────

@router.post("/device-token", status_code=status.HTTP_200_OK)
def save_device_token(
    req: DeviceTokenRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Registers an FCM device token for the authenticated user.
    Supports multiple devices, updates refreshed tokens, and reactivates existing ones.
    """
    token_record = register_device_token(
        db=db,
        user_id=current_user.id,
        device_token=req.device_token,
        device_type=req.device_type or "web"
    )
    return {
        "success": True,
        "message": "Device token registered successfully.",
        "id": str(token_record.id),
        "device_type": token_record.device_type,
        "is_active": token_record.is_active,
        "updated_at": token_record.updated_at
    }


@router.post("/device-token/remove", status_code=status.HTTP_200_OK)
def delete_device_token(
    req: RemoveTokenRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Deactivates a device token upon user logout or app unregistration.
    """
    removed = remove_device_token(
        db=db,
        user_id=current_user.id,
        device_token=req.device_token
    )
    return {
        "success": True,
        "message": "Device token deactivated." if removed else "Device token not found."
    }


@router.get("/device-tokens")
def get_user_device_tokens(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Lists active device tokens registered for current user.
    """
    tokens = db.query(DeviceToken).filter(
        DeviceToken.user_id == current_user.id,
        DeviceToken.is_active == True
    ).all()
    return [
        {
            "id": str(t.id),
            "device_type": t.device_type,
            "device_token_preview": t.device_token[:16] + "...",
            "created_at": t.created_at,
            "updated_at": t.updated_at
        }
        for t in tokens
    ]


# ── Notification History Endpoints ─────────────────────────────────────

@router.get("")
def get_my_notifications(
    unread_only: bool = Query(False),
    limit: int = Query(50, le=100),
    offset: int = Query(0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Fetches notification history for current user in any dashboard.
    Supports unread filtering, limit, offset, and returns booking links.
    """
    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(Notification.is_read == False)

    notifications = query.order_by(desc(Notification.created_at)).offset(offset).limit(limit).all()

    return [
        {
            "id": str(n.id),
            "title": n.title,
            "body": n.body,
            "message": n.message or n.body,
            "type": n.notification_type.value if hasattr(n.notification_type, 'value') else str(n.notification_type),
            "related_booking_id": str(n.related_booking_id) if n.related_booking_id else None,
            "booking_link": f"/bookings/{n.related_booking_id}" if n.related_booking_id else None,
            "is_read": n.is_read,
            "delivery_status": n.delivery_status or "delivered",
            "sent_at": n.sent_at,
            "data": n.data,
            "created_at": n.created_at,
        }
        for n in notifications
    ]


@router.get("/unread-count")
def get_unread_count(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get count of unread notifications for badge display."""
    count = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id, Notification.is_read == False)
        .count()
    )
    return {"unread_count": count}


@router.put("/{notification_id}/read")
def mark_as_read(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark a specific notification as read."""
    notif = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    ).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"message": "Notification marked as read.", "id": str(notif.id)}


@router.put("/read-all")
def mark_all_as_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark all notifications as read for current user."""
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False,
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read."}


@router.delete("/{notification_id}")
def delete_notification(
    notification_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Delete a notification from history."""
    notif = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    ).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    db.delete(notif)
    db.commit()
    return {"message": "Notification deleted successfully."}
