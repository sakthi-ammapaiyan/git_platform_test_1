"""
Customers Router – Customer profile, address management, favourite workers, and recurring bookings.
"""
import uuid
from datetime import datetime, date
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc
from typing import Optional, List

try:
    from database import get_db
    from models import (
        User, CustomerProfile, ServiceBooking, UserRole,
        CustomerAddress, CustomerFavouriteWorker, RecurringBookingSchedule,
        WorkerProfile, WorkerLeaveCalendar
    )
    from auth_middleware import get_current_user, require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, CustomerProfile, ServiceBooking, UserRole,
        CustomerAddress, CustomerFavouriteWorker, RecurringBookingSchedule,
        WorkerProfile, WorkerLeaveCalendar
    )
    from fastapi_backend.auth_middleware import get_current_user, require_roles

router = APIRouter(prefix="/api/customers", tags=["Customers"])


# ── Schemas ───────────────────────────────────────────────────────────

class CustomerProfileUpdate(BaseModel):
    address: Optional[str] = None
    city: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    profile_image_url: Optional[str] = None


class AddressCreate(BaseModel):
    label: str = Field("Home", description="Home | Office | Parents | Other")
    recipient_name: Optional[str] = None
    phone_number: Optional[str] = None
    address_line: str = Field(..., min_length=5)
    landmark: Optional[str] = None
    city: str = "Coimbatore"
    district: str = "Coimbatore"
    postal_code: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    is_default: bool = False


class RecurringBookingCreate(BaseModel):
    service_category: str
    address: str
    frequency: str = Field("weekly", description="daily | weekly | bi_weekly | monthly")
    preferred_time_slot: str = "10:00 AM"
    day_of_week: Optional[str] = "Monday"
    day_of_month: Optional[int] = 1
    start_date: date
    end_date: Optional[date] = None
    notes: Optional[str] = None


# ── Profile Endpoints ─────────────────────────────────────────────────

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
            "worker_id": str(b.worker_id) if b.worker_id else None,
            "created_at": b.created_at,
        }
        for b in bookings
    ]


# ── Multiple Addresses Management ─────────────────────────────────────

@router.get("/addresses")
def list_addresses(
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Retrieve all saved addresses for the authenticated customer."""
    addrs = (
        db.query(CustomerAddress)
        .filter(CustomerAddress.customer_id == current_user.id)
        .order_by(desc(CustomerAddress.is_default), CustomerAddress.created_at)
        .all()
    )
    return [
        {
            "id": str(a.id),
            "label": a.label,
            "recipient_name": a.recipient_name or current_user.full_name,
            "phone_number": a.phone_number or current_user.phone_number,
            "address_line": a.address_line,
            "landmark": a.landmark,
            "city": a.city,
            "district": a.district,
            "postal_code": a.postal_code,
            "latitude": a.latitude,
            "longitude": a.longitude,
            "is_default": a.is_default,
            "created_at": a.created_at
        }
        for a in addrs
    ]


@router.post("/addresses", status_code=status.HTTP_201_CREATED)
def add_address(
    req: AddressCreate,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Save a new family, home, or office delivery address."""
    # If set as default, unset other defaults
    if req.is_default:
        db.query(CustomerAddress).filter(CustomerAddress.customer_id == current_user.id).update({"is_default": False})

    # If first address, make it default automatically
    existing_count = db.query(CustomerAddress).filter(CustomerAddress.customer_id == current_user.id).count()
    is_def = req.is_default or (existing_count == 0)

    addr = CustomerAddress(
        customer_id=current_user.id,
        label=req.label,
        recipient_name=req.recipient_name or current_user.full_name,
        phone_number=req.phone_number or current_user.phone_number,
        address_line=req.address_line,
        landmark=req.landmark,
        city=req.city,
        district=req.district,
        postal_code=req.postal_code,
        latitude=req.latitude,
        longitude=req.longitude,
        is_default=is_def
    )
    db.add(addr)
    db.commit()
    db.refresh(addr)
    return {"status": "success", "address_id": str(addr.id), "message": "Address added successfully."}


@router.put("/addresses/{address_id}/default")
def set_default_address(
    address_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Set an address as the default booking location."""
    addr = db.query(CustomerAddress).filter(
        CustomerAddress.id == address_id,
        CustomerAddress.customer_id == current_user.id
    ).first()
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found.")

    db.query(CustomerAddress).filter(CustomerAddress.customer_id == current_user.id).update({"is_default": False})
    addr.is_default = True
    db.commit()
    return {"status": "success", "message": f"'{addr.label}' is now your default address."}


@router.delete("/addresses/{address_id}")
def delete_address(
    address_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Remove a saved address."""
    addr = db.query(CustomerAddress).filter(
        CustomerAddress.id == address_id,
        CustomerAddress.customer_id == current_user.id
    ).first()
    if not addr:
        raise HTTPException(status_code=404, detail="Address not found.")

    db.delete(addr)
    db.commit()
    return {"status": "success", "message": "Address removed."}


# ── Favourite Workers & Quick Rebooking ───────────────────────────────

@router.get("/favourites")
def list_favourite_workers(
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """List customer's saved favourite workers with availability and stats."""
    favs = (
        db.query(CustomerFavouriteWorker)
        .filter(CustomerFavouriteWorker.customer_id == current_user.id)
        .order_by(desc(CustomerFavouriteWorker.created_at))
        .all()
    )
    results = []
    for f in favs:
        w_user = f.worker
        wp = w_user.worker_profile if w_user else None
        results.append({
            "worker_id": str(f.worker_id),
            "full_name": w_user.full_name if w_user else "Worker",
            "phone_number": w_user.phone_number if w_user else "N/A",
            "service_categories": wp.service_categories if wp else [],
            "rating": wp.average_rating if wp else 5.0,
            "jobs_completed": wp.total_jobs_completed if wp else 0,
            "is_available": wp.is_available if wp else False,
            "notes": f.notes,
            "saved_at": f.created_at
        })
    return results


@router.post("/favourites/{worker_id}")
def add_favourite_worker(
    worker_id: uuid.UUID,
    notes: Optional[str] = Query(None),
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Save a worker to favourites for quick rebooking."""
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found.")

    existing = db.query(CustomerFavouriteWorker).filter(
        CustomerFavouriteWorker.customer_id == current_user.id,
        CustomerFavouriteWorker.worker_id == worker_id
    ).first()
    if existing:
        return {"status": "success", "message": f"{worker.full_name} is already in your favourites."}

    fav = CustomerFavouriteWorker(
        customer_id=current_user.id,
        worker_id=worker_id,
        notes=notes or "Reliable cooperative technician"
    )
    db.add(fav)
    db.commit()
    return {"status": "success", "message": f"{worker.full_name} added to your favourite workers!"}


@router.delete("/favourites/{worker_id}")
def remove_favourite_worker(
    worker_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Remove a worker from favourites."""
    fav = db.query(CustomerFavouriteWorker).filter(
        CustomerFavouriteWorker.customer_id == current_user.id,
        CustomerFavouriteWorker.worker_id == worker_id
    ).first()
    if not fav:
        raise HTTPException(status_code=404, detail="Worker not found in favourites.")

    db.delete(fav)
    db.commit()
    return {"status": "success", "message": "Worker removed from favourites."}


@router.get("/favourites/{worker_id}/availability")
def check_favourite_availability(
    worker_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Check favourite worker real-time availability and leaves for rebooking."""
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker or not worker.worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    wp = worker.worker_profile
    leaves = db.query(WorkerLeaveCalendar).filter(
        WorkerLeaveCalendar.worker_id == worker_id,
        WorkerLeaveCalendar.leave_date >= date.today()
    ).all()

    return {
        "worker_id": str(worker.id),
        "name": worker.full_name,
        "is_available": wp.is_available,
        "working_hours": wp.working_hours,
        "upcoming_leaves": [
            {"date": str(l.leave_date), "reason": l.reason}
            for l in leaves
        ],
        "can_rebook_now": wp.is_available
    }


# ── Recurring Service Bookings ────────────────────────────────────────

@router.get("/recurring-bookings")
def list_recurring_bookings(
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Retrieve customer's active and paused recurring service schedules."""
    schedules = (
        db.query(RecurringBookingSchedule)
        .filter(RecurringBookingSchedule.customer_id == current_user.id)
        .order_by(desc(RecurringBookingSchedule.created_at))
        .all()
    )
    return [
        {
            "id": str(s.id),
            "service_category": s.service_category,
            "address": s.address,
            "frequency": s.frequency,
            "preferred_time_slot": s.preferred_time_slot,
            "day_of_week": s.day_of_week,
            "start_date": str(s.start_date),
            "end_date": str(s.end_date) if s.end_date else None,
            "is_active": s.is_active,
            "is_paused": s.is_paused,
            "notes": s.notes,
            "created_at": s.created_at
        }
        for s in schedules
    ]


@router.post("/recurring-bookings", status_code=status.HTTP_201_CREATED)
def create_recurring_booking(
    req: RecurringBookingCreate,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Create a new automated recurring booking schedule."""
    sched = RecurringBookingSchedule(
        customer_id=current_user.id,
        service_category=req.service_category,
        address=req.address,
        frequency=req.frequency,
        preferred_time_slot=req.preferred_time_slot,
        day_of_week=req.day_of_week,
        day_of_month=req.day_of_month,
        start_date=req.start_date,
        end_date=req.end_date,
        is_active=True,
        is_paused=False,
        notes=req.notes
    )
    db.add(sched)
    db.commit()
    db.refresh(sched)

    return {
        "status": "success",
        "schedule_id": str(sched.id),
        "message": f"Recurring {req.frequency} service schedule for {req.service_category} established successfully!"
    }


@router.put("/recurring-bookings/{schedule_id}/pause")
def pause_recurring_booking(
    schedule_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Pause an active recurring service schedule."""
    sched = db.query(RecurringBookingSchedule).filter(
        RecurringBookingSchedule.id == schedule_id,
        RecurringBookingSchedule.customer_id == current_user.id
    ).first()
    if not sched:
        raise HTTPException(status_code=404, detail="Recurring schedule not found.")

    sched.is_paused = True
    sched.updated_at = datetime.utcnow()
    db.commit()
    return {"status": "success", "message": "Recurring schedule paused."}


@router.put("/recurring-bookings/{schedule_id}/resume")
def resume_recurring_booking(
    schedule_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Resume a paused recurring service schedule."""
    sched = db.query(RecurringBookingSchedule).filter(
        RecurringBookingSchedule.id == schedule_id,
        RecurringBookingSchedule.customer_id == current_user.id
    ).first()
    if not sched:
        raise HTTPException(status_code=404, detail="Recurring schedule not found.")

    sched.is_paused = False
    sched.updated_at = datetime.utcnow()
    db.commit()
    return {"status": "success", "message": "Recurring schedule resumed."}


@router.delete("/recurring-bookings/{schedule_id}")
def cancel_recurring_booking(
    schedule_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db)
):
    """Cancel and delete a recurring booking schedule."""
    sched = db.query(RecurringBookingSchedule).filter(
        RecurringBookingSchedule.id == schedule_id,
        RecurringBookingSchedule.customer_id == current_user.id
    ).first()
    if not sched:
        raise HTTPException(status_code=404, detail="Recurring schedule not found.")

    db.delete(sched)
    db.commit()
    return {"status": "success", "message": "Recurring schedule cancelled."}
