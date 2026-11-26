"""
Customers Router – Customer profile and booking management.
"""
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional

try:
    from database import get_db
    from models import User, CustomerProfile, ServiceBooking, UserRole
    from auth_middleware import get_current_user, require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, CustomerProfile, ServiceBooking, UserRole
    from fastapi_backend.auth_middleware import get_current_user, require_roles

router = APIRouter(prefix="/api/customers", tags=["Customers"])


class CustomerProfileUpdate(BaseModel):
    address: Optional[str] = None
    city: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    profile_image_url: Optional[str] = None


@router.get("/profile")
def get_my_profile(
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Get current customer's profile details."""
    cp = current_user.customer_profile
    if not cp:
        raise HTTPException(status_code=404, detail="Customer profile not found.")
    return {
        "id": str(cp.id),
        "user_id": str(cp.user_id),
        "full_name": current_user.full_name,
        "phone_number": current_user.phone_number,
        "email": current_user.email,
        "address": cp.address,
        "city": cp.city,
        "latitude": cp.latitude,
        "longitude": cp.longitude,
        "profile_image_url": cp.profile_image_url,
        "preferred_language": current_user.preferred_language,
    }


@router.put("/profile")
def update_profile(
    req: CustomerProfileUpdate,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Update customer profile."""
    cp = current_user.customer_profile
    if not cp:
        raise HTTPException(status_code=404, detail="Customer profile not found.")
    update_data = req.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(cp, field, value)
    db.commit()
    return {"message": "Profile updated successfully."}


@router.get("/bookings")
def get_my_bookings(
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Get all bookings for the current customer."""
    bookings = (
        db.query(ServiceBooking)
        .filter(ServiceBooking.customer_id == current_user.id)
        .order_by(ServiceBooking.created_at.desc())
        .all()
    )
    return [
        {
            "id": str(b.id),
            "service_category": b.service_category,
            "status": b.status.value,
            "booking_type": b.booking_type.value if hasattr(b.booking_type, 'value') else b.booking_type,
            "address": b.address,
            "total_amount": float(b.total_amount) if b.total_amount else None,
            "booking_time": b.booking_time,
            "is_emergency": b.is_emergency,
            "worker_name": b.worker.full_name if b.worker else None,
            "created_at": b.created_at,
        }
        for b in bookings
    ]

