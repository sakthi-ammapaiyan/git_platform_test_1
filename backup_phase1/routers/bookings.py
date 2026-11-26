"""
Bookings Router – Service booking management with emergency support.
"""
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from typing import Optional, List

try:
    from database import get_db
    from models import (
        User, ServiceBooking, UserRole, BookingStatus, BookingType,
        PaymentStatus, WorkerProfile, VerificationStatus, Notification
    )
    from auth_middleware import require_roles, get_current_user
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, ServiceBooking, UserRole, BookingStatus, BookingType,
        PaymentStatus, WorkerProfile, VerificationStatus, Notification
    )
    from fastapi_backend.auth_middleware import require_roles, get_current_user

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])


# ── Schemas ───────────────────────────────────────────────────────────

class BookingCreateRequest(BaseModel):
    service_category: str
    address: str
    description: Optional[str] = None
    booking_time: Optional[datetime] = None
    scheduled_at: Optional[datetime] = None
    total_amount: Optional[float] = 350.0
    customer_latitude: Optional[float] = None
    customer_longitude: Optional[float] = None
    is_emergency: bool = False
    booking_type: str = "immediate"


class BookingStatusUpdate(BaseModel):
    status: str


class AssignWorkerRequest(BaseModel):
    worker_id: uuid.UUID


# ── Customer Endpoints ────────────────────────────────────────────────

@router.post("", status_code=status.HTTP_201_CREATED)
def create_booking(
    req: BookingCreateRequest,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Create a new service booking."""
    booking_type_val = req.booking_type
    if req.is_emergency:
        booking_type_val = "emergency"

    booking = ServiceBooking(
        customer_id=current_user.id,
        service_category=req.service_category,
        description=req.description,
        address=req.address,
        booking_time=req.booking_time or datetime.utcnow(),
        scheduled_at=req.scheduled_at,
        total_amount=req.total_amount,
        quoted_price=req.total_amount,
        customer_latitude=req.customer_latitude,
        customer_longitude=req.customer_longitude,
        booking_type=booking_type_val,
        is_emergency=req.is_emergency,
        status=BookingStatus.requested,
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
        "booking_type": booking.booking_type.value if hasattr(booking.booking_type, 'value') else booking.booking_type,
        "is_emergency": booking.is_emergency,
        "total_amount": booking.total_amount,
        "created_at": booking.created_at,
        "message": "Booking created successfully! Looking for available workers.",
    }


@router.get("")
def list_my_bookings(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List bookings for the authenticated user (customer, worker, or admin)."""
    if current_user.role == UserRole.customer:
        query = db.query(ServiceBooking).filter(ServiceBooking.customer_id == current_user.id)
    elif current_user.role == UserRole.worker:
        query = db.query(ServiceBooking).filter(ServiceBooking.worker_id == current_user.id)
    else:
        query = db.query(ServiceBooking)

    if status_filter:
        query = query.filter(ServiceBooking.status == status_filter)

    bookings = query.order_by(ServiceBooking.created_at.desc()).all()

    return [
        {
            "id": str(b.id),
            "customer_id": str(b.customer_id),
            "worker_id": str(b.worker_id) if b.worker_id else None,
            "service_category": b.service_category,
            "description": b.description,
            "address": b.address,
            "status": b.status.value,
            "booking_type": b.booking_type.value if hasattr(b.booking_type, 'value') else b.booking_type,
            "is_emergency": b.is_emergency,
            "total_amount": b.total_amount,
            "payment_status": b.payment_status.value if hasattr(b.payment_status, 'value') else b.payment_status,
            "customer_name": b.customer.full_name if b.customer else None,
            "worker_name": b.worker.full_name if b.worker else None,
            "booking_time": b.booking_time,
            "scheduled_at": b.scheduled_at,
            "started_at": b.started_at,
            "completed_at": b.completed_at,
            "created_at": b.created_at,
        }
        for b in bookings
    ]


@router.get("/{booking_id}")
def get_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get booking details."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    # Access control
    if current_user.role == UserRole.customer and str(booking.customer_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied.")
    if current_user.role == UserRole.worker and str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied.")

    return {
        "id": str(booking.id),
        "customer_id": str(booking.customer_id),
        "worker_id": str(booking.worker_id) if booking.worker_id else None,
        "service_category": booking.service_category,
        "description": booking.description,
        "address": booking.address,
        "customer_latitude": booking.customer_latitude,
        "customer_longitude": booking.customer_longitude,
        "status": booking.status.value,
        "booking_type": booking.booking_type.value if hasattr(booking.booking_type, 'value') else booking.booking_type,
        "is_emergency": booking.is_emergency,
        "total_amount": booking.total_amount,
        "quoted_price": float(booking.quoted_price) if booking.quoted_price else None,
        "final_price": float(booking.final_price) if booking.final_price else None,
        "payment_status": booking.payment_status.value if hasattr(booking.payment_status, 'value') else booking.payment_status,
        "customer_name": booking.customer.full_name if booking.customer else None,
        "worker_name": booking.worker.full_name if booking.worker else None,
        "booking_time": booking.booking_time,
        "scheduled_at": booking.scheduled_at,
        "started_at": booking.started_at,
        "completed_at": booking.completed_at,
        "cancellation_reason": booking.cancellation_reason,
        "created_at": booking.created_at,
    }


# ── Worker Endpoints ──────────────────────────────────────────────────

@router.put("/{booking_id}/accept")
def accept_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker accepts a booking assignment."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if booking.status not in [BookingStatus.requested, BookingStatus.assigned]:
        raise HTTPException(status_code=400, detail=f"Cannot accept booking in '{booking.status.value}' status.")

    booking.worker_id = current_user.id
    booking.status = BookingStatus.accepted
    db.commit()

    return {"message": "Booking accepted successfully.", "status": "accepted"}


@router.put("/{booking_id}/reject")
def reject_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker rejects a booking. Returns it to requested status for re-assignment."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if booking.worker_id and str(booking.worker_id) == str(current_user.id):
        booking.worker_id = None
        booking.status = BookingStatus.requested
        db.commit()

    return {"message": "Booking rejected. It will be reassigned to another worker."}


@router.put("/{booking_id}/start")
def start_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker marks service as started."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Not your booking.")
    booking.status = BookingStatus.in_progress
    booking.started_at = datetime.utcnow()
    db.commit()
    return {"message": "Service started.", "status": "in_progress"}


@router.put("/{booking_id}/complete")
def complete_booking(
    booking_id: uuid.UUID,
    final_amount: Optional[float] = None,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker marks service as completed."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Not your booking.")
    booking.status = BookingStatus.completed
    booking.completed_at = datetime.utcnow()
    if final_amount is not None:
        booking.final_price = final_amount
        booking.total_amount = final_amount

    # Increment worker's completed jobs count
    wp = current_user.worker_profile
    if wp:
        wp.total_jobs_completed = (wp.total_jobs_completed or 0) + 1

    db.commit()
    return {"message": "Service completed successfully!", "status": "completed"}


@router.put("/{booking_id}/cancel")
def cancel_booking(
    booking_id: uuid.UUID,
    reason: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Cancel a booking (customer or admin)."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if current_user.role == UserRole.customer and str(booking.customer_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You can only cancel your own bookings.")

    if booking.status in [BookingStatus.completed, BookingStatus.cancelled]:
        raise HTTPException(status_code=400, detail=f"Cannot cancel booking in '{booking.status.value}' status.")

    booking.status = BookingStatus.cancelled
    booking.cancellation_reason = reason or "Cancelled by user."
    db.commit()

    return {"message": "Booking cancelled.", "status": "cancelled"}


# ── Admin Endpoints ───────────────────────────────────────────────────

@router.put("/{booking_id}/assign")
def assign_worker(
    booking_id: uuid.UUID,
    req: AssignWorkerRequest,
    current_user: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """Admin manually assigns a worker to a booking."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    worker = db.query(User).filter(User.id == req.worker_id, User.role == UserRole.worker).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found.")

    booking.worker_id = req.worker_id
    booking.status = BookingStatus.assigned
    db.commit()

    return {"message": f"Worker {worker.full_name} assigned to booking.", "status": "assigned"}


@router.get("/admin/all")
def list_all_bookings(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db),
):
    """Admin/Helpline: List all bookings with filters."""
    query = db.query(ServiceBooking)
    if status_filter:
        query = query.filter(ServiceBooking.status == status_filter)
    bookings = query.order_by(ServiceBooking.created_at.desc()).limit(200).all()

    return [
        {
            "id": str(b.id),
            "customer_name": b.customer.full_name if b.customer else "Unknown",
            "worker_name": b.worker.full_name if b.worker else "Unassigned",
            "service_category": b.service_category,
            "status": b.status.value,
            "is_emergency": b.is_emergency,
            "total_amount": b.total_amount,
            "payment_status": b.payment_status.value if hasattr(b.payment_status, 'value') else b.payment_status,
            "created_at": b.created_at,
        }
        for b in bookings
    ]


@router.get("/admin/stats")
def booking_stats(
    current_user: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """Admin dashboard booking statistics."""
    total = db.query(ServiceBooking).count()
    pending = db.query(ServiceBooking).filter(ServiceBooking.status == BookingStatus.requested).count()
    active = db.query(ServiceBooking).filter(ServiceBooking.status.in_([
        BookingStatus.accepted, BookingStatus.en_route, BookingStatus.in_progress
    ])).count()
    completed = db.query(ServiceBooking).filter(ServiceBooking.status == BookingStatus.completed).count()
    cancelled = db.query(ServiceBooking).filter(ServiceBooking.status == BookingStatus.cancelled).count()
    emergencies = db.query(ServiceBooking).filter(ServiceBooking.is_emergency == True).count()

    return {
        "total": total,
        "pending": pending,
        "active": active,
        "completed": completed,
        "cancelled": cancelled,
        "emergencies": emergencies,
    }
