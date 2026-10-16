from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, List

try:
    from database import get_db
    from models import User, ServiceBooking, UserRole, BookingStatus
    from auth_middleware import require_roles, get_current_user
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, ServiceBooking, UserRole, BookingStatus
    from fastapi_backend.auth_middleware import require_roles, get_current_user

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])

class BookingCreateRequest(BaseModel):
    service_category: str
    address: str
    booking_time: Optional[datetime] = None
    total_amount: Optional[float] = 350.0

@router.post("", status_code=status.HTTP_201_CREATED)
def create_booking(
    req: BookingCreateRequest,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Create a new service booking for an authenticated customer."""
    booking = ServiceBooking(
        customer_id=current_user.id,
        service_category=req.service_category,
        address=req.address,
        booking_time=req.booking_time or datetime.utcnow(),
        total_amount=req.total_amount,
        status=BookingStatus.requested
    )
    db.add(booking)
    db.commit()
    db.refresh(booking)
    return {
        "id": str(booking.id),
        "customer_id": str(booking.customer_id),
        "service_category": booking.service_category,
        "address": booking.address,
        "status": booking.status.value,
        "total_amount": booking.total_amount,
        "created_at": booking.created_at
    }

@router.get("")
def list_my_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """List bookings for the authenticated customer or worker."""
    if current_user.role == UserRole.customer:
        bookings = db.query(ServiceBooking).filter(ServiceBooking.customer_id == current_user.id).all()
    elif current_user.role == UserRole.worker:
        bookings = db.query(ServiceBooking).filter(ServiceBooking.worker_id == current_user.id).all()
    else:
        bookings = db.query(ServiceBooking).all()
    
    return [
        {
            "id": str(b.id),
            "customer_id": str(b.customer_id),
            "service_category": b.service_category,
            "address": b.address,
            "status": b.status.value,
            "total_amount": b.total_amount,
            "created_at": b.created_at
        }
        for b in bookings
    ]
