"""
Notifications Router – Push and in-app notification management.
"""
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional

try:
    from database import get_db
    from models import Notification, NotificationType, User, UserRole
    from auth_middleware import get_current_user
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import Notification, NotificationType, User, UserRole
    from fastapi_backend.auth_middleware import get_current_user

router = APIRouter(prefix="/api/notifications", tags=["Notifications"])


class NotificationCreate(BaseModel):
    user_id: uuid.UUID
    title: str
    body: str
    notification_type: str = "system"
    data: Optional[dict] = None


@router.get("")
def get_my_notifications(
    unread_only: bool = Query(False),
    limit: int = Query(50, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get notifications for the current user."""
    query = db.query(Notification).filter(Notification.user_id == current_user.id)
    if unread_only:
        query = query.filter(Notification.is_read == False)
    notifications = query.order_by(Notification.created_at.desc()).limit(limit).all()
    return [
        {
            "id": str(n.id),
            "title": n.title,
            "body": n.body,
            "type": n.notification_type.value if hasattr(n.notification_type, 'value') else n.notification_type,
            "is_read": n.is_read,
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
    """Get count of unread notifications."""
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
    """Mark a notification as read."""
    notif = db.query(Notification).filter(
        Notification.id == notification_id,
        Notification.user_id == current_user.id,
    ).first()
    if not notif:
        raise HTTPException(status_code=404, detail="Notification not found.")
    notif.is_read = True
    db.commit()
    return {"message": "Notification marked as read."}


@router.put("/read-all")
def mark_all_as_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark all notifications as read for the current user."""
    db.query(Notification).filter(
        Notification.user_id == current_user.id,
        Notification.is_read == False,
    ).update({"is_read": True})
    db.commit()
    return {"message": "All notifications marked as read."}


def create_notification(db: Session, user_id, title: str, body: str, ntype: str = "system", data: dict = None):
    """Helper function to create a notification (used by other routers)."""
    notif = Notification(
        user_id=user_id,
        title=title,
        body=body,
        notification_type=ntype,
        data=data,
    )
    db.add(notif)
    return notif

