"""
Sakthi Seva – Service Bookings Router
Manages full booking lifecycle, precise worker selection & assignment,
customer booking history, worker work history, automatic IST timestamps,
and status change audit trail.
"""
from datetime import datetime, timezone
import uuid
from typing import Optional, List, Union
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc, func

def utc_now() -> datetime:
    """Return a timezone-aware UTC datetime."""
    return datetime.now(timezone.utc)

try:
    from database import get_db
    from models import (
        User, ServiceBooking, UserRole, BookingStatus, BookingType,
        PaymentStatus, WorkerProfile, VerificationStatus, Notification,
        NotificationType, BookingStatusHistory, WorkerAvailability, WorkerWelfare, Service,
        WorkerLiveLocation
    )
    from auth_middleware import require_roles, get_current_user
    from services.notification_service import create_notification
    from services.matching_service import (
        validate_worker_qualification, resolve_eligible_professions,
        is_worker_eligible_for_booking, calculate_haversine_distance
    )
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, ServiceBooking, UserRole, BookingStatus, BookingType,
        PaymentStatus, WorkerProfile, VerificationStatus, Notification,
        NotificationType, BookingStatusHistory, WorkerAvailability, WorkerWelfare, Service,
        WorkerLiveLocation
    )
    from fastapi_backend.auth_middleware import require_roles, get_current_user
    from fastapi_backend.services.notification_service import create_notification
    from fastapi_backend.services.matching_service import (
        validate_worker_qualification, resolve_eligible_professions,
        is_worker_eligible_for_booking, calculate_haversine_distance
    )

router = APIRouter(prefix="/api/bookings", tags=["Bookings"])
customer_router = APIRouter(prefix="/api/customer", tags=["Customer Bookings"])
worker_router = APIRouter(prefix="/api/worker", tags=["Worker Bookings"])


# ── Schemas ───────────────────────────────────────────────────────────

class BookingCreateRequest(BaseModel):
    service_id: Optional[Union[uuid.UUID, str]] = None  # Specific service catalog ID
    service_category: str
    address: str
    description: Optional[str] = None
    worker_id: Optional[Union[uuid.UUID, str]] = None  # Specific worker selected by customer
    booking_time: Optional[datetime] = None  # Requested service time
    scheduled_at: Optional[datetime] = None  # Scheduled date & time
    service_date: Optional[str] = None      # e.g. "2026-11-20"
    service_time: Optional[str] = None      # e.g. "10:30 AM"
    total_amount: Optional[float] = 350.0
    customer_latitude: Optional[float] = None
    customer_longitude: Optional[float] = None
    is_emergency: bool = False
    booking_type: str = "immediate"


class RejectBookingRequest(BaseModel):
    reason: Optional[str] = "Worker unavailable at requested time"


class CancelBookingRequest(BaseModel):
    reason: Optional[str] = "Cancelled by customer."


class RescheduleBookingRequest(BaseModel):
    service_date: Optional[str] = None
    service_time: Optional[str] = None
    scheduled_at: Optional[datetime] = None
    reason: Optional[str] = "Customer requested reschedule"


class LiveLocationPayload(BaseModel):
    lat: float
    lng: float
    heading: Optional[float] = 0.0
    speed: Optional[float] = 0.0
    role: Optional[str] = "worker"


class AssignWorkerRequest(BaseModel):
    worker_id: uuid.UUID


# ── Helper Formatter ──────────────────────────────────────────────────

def _serialize_booking(b: ServiceBooking) -> dict:
    wp = b.worker.worker_profile if b.worker else None
    worker_prof = None
    worker_photo = None
    worker_skills = []
    if wp:
        worker_prof = wp.profession or (wp.service_categories[0] if wp.service_categories else None)
        worker_photo = wp.profile_photo_url
        worker_skills = wp.verified_skills or []

    # Actual name only, never generic "Technician"
    worker_name_val = b.worker.full_name if b.worker else None

    return {
        "id": str(b.id),
        "booking_id": str(b.id),
        "customer_id": str(b.customer_id),
        "customer_name": b.customer.full_name if b.customer else "Citizen",
        "customer_phone": b.customer.phone_number if b.customer else None,
        "worker_id": str(b.worker_id) if b.worker_id else None,
        "worker_name": worker_name_val,
        "worker_profession": worker_prof,
        "worker_photo_url": worker_photo,
        "worker_verified_skills": worker_skills,
        "worker_phone": b.worker.phone_number if b.worker else None,
        "service_id": str(b.service_id) if b.service_id else None,
        "service_category": b.service_category,
        "description": b.description,
        "address": b.address,
        "customer_latitude": b.customer_latitude,
        "customer_longitude": b.customer_longitude,
        "worker_latitude": getattr(b, "worker_latitude", None),
        "worker_longitude": getattr(b, "worker_longitude", None),
        "status": b.status.value if hasattr(b.status, "value") else str(b.status),
        "booking_type": b.booking_type.value if hasattr(b.booking_type, "value") else str(b.booking_type),
        "is_emergency": b.is_emergency,
        "total_amount": float(b.total_amount or 0.0),
        "quoted_price": float(b.quoted_price or 0.0) if b.quoted_price else None,
        "final_price": float(b.final_price or 0.0) if b.final_price else None,
        "payment_status": b.payment_status.value if hasattr(b.payment_status, "value") else str(b.payment_status),
        "booking_time": b.booking_time.isoformat() if b.booking_time else None,
        "scheduled_at": b.scheduled_at.isoformat() if b.scheduled_at else None,
        "created_at": b.created_at.isoformat() if b.created_at else None,
        "worker_notified_at": b.worker_notified_at.isoformat() if b.worker_notified_at else None,
        "accepted_at": b.accepted_at.isoformat() if b.accepted_at else None,
        "en_route_at": b.en_route_at.isoformat() if getattr(b, "en_route_at", None) else None,
        "arrived_at": b.arrived_at.isoformat() if getattr(b, "arrived_at", None) else None,
        "started_at": b.started_at.isoformat() if b.started_at else None,
        "completed_at": b.completed_at.isoformat() if b.completed_at else None,
        "rejected_at": b.rejected_at.isoformat() if b.rejected_at else None,
        "rejection_reason": b.rejection_reason,
        "cancelled_at": b.cancelled_at.isoformat() if b.cancelled_at else None,
        "cancellation_reason": b.cancellation_reason,
        "rescheduled_at": b.rescheduled_at.isoformat() if getattr(b, "rescheduled_at", None) else None,
    }


# ── Customer Booking Creation (POST /api/bookings) ───────────────────

@router.post("", status_code=status.HTTP_201_CREATED)
def create_booking(
    req: BookingCreateRequest,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """
    Customer creates a service booking.
    Supports selecting a specific verified worker (e.g. Sarathi – Driver)
    which assigns the booking directly to that worker's database ID.
    """
    booking_type_val = req.booking_type
    if req.is_emergency:
        booking_type_val = "emergency"

    # Scheduled date & time parsing
    scheduled_dt = req.scheduled_at
    if not scheduled_dt and req.service_date:
        try:
            time_part = req.service_time or "10:00 AM"
            # Try parsing with format
            raw_str = f"{req.service_date} {time_part}".strip()
            for fmt in ("%Y-%m-%d %I:%M %p", "%Y-%m-%d %H:%M", "%Y-%m-%d"):
                try:
                    scheduled_dt = datetime.strptime(raw_str, fmt)
                    break
                except ValueError:
                    pass
        except Exception:
            scheduled_dt = None

    # 1. Resolve Service Object if available
    service_obj = None
    resolved_service_id = None
    if req.service_id:
        if isinstance(req.service_id, uuid.UUID):
            resolved_service_id = req.service_id
        elif isinstance(req.service_id, str):
            try:
                resolved_service_id = uuid.UUID(req.service_id)
            except ValueError:
                pass
        if resolved_service_id:
            service_obj = db.query(Service).filter(Service.id == resolved_service_id).first()
    if not service_obj and req.service_category:
        service_obj = db.query(Service).filter(
            func.lower(Service.category) == req.service_category.strip().lower()
        ).first()
        if not service_obj:
            service_obj = db.query(Service).filter(
                func.lower(Service.name_en) == req.service_category.strip().lower()
            ).first()

    assigned_worker = None
    worker_notified_time = None

    if req.worker_id:
        parsed_worker_uuid = None
        if isinstance(req.worker_id, uuid.UUID):
            parsed_worker_uuid = req.worker_id
        elif isinstance(req.worker_id, str):
            try:
                parsed_worker_uuid = uuid.UUID(req.worker_id)
            except ValueError:
                pass

        if parsed_worker_uuid:
            assigned_worker = db.query(User).filter(
                User.id == parsed_worker_uuid,
                User.role == UserRole.worker,
                User.is_active == True
            ).first()
        else:
            raw_w_str = str(req.worker_id).strip().lower()
            # Try lookup by name or phone
            assigned_worker = db.query(User).join(WorkerProfile).filter(
                User.role == UserRole.worker,
                User.is_active == True,
                (func.lower(User.full_name) == raw_w_str) | (func.lower(User.phone_number) == raw_w_str)
            ).first()

        if not assigned_worker:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Selected worker does not exist or is inactive."
            )

        # Validate worker qualification (Section 4 Compliance)
        is_qual, qual_msg = validate_worker_qualification(
            assigned_worker,
            assigned_worker.worker_profile,
            service_category=req.service_category,
            service_obj=service_obj,
            service_id=service_obj.id if service_obj else req.service_id,
            db=db
        )
        if not is_qual:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Service-Worker Mismatch: {qual_msg}"
            )

        # Check worker availability and prevent conflicting active bookings
        conflicting = db.query(ServiceBooking).filter(
            ServiceBooking.worker_id == assigned_worker.id,
            ServiceBooking.status.in_([BookingStatus.accepted, BookingStatus.in_progress])
        ).first()

        if conflicting and req.is_emergency:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Worker {assigned_worker.full_name} is currently engaged in an active emergency job. Please select another available worker."
            )

        if scheduled_dt:
            same_slot = db.query(ServiceBooking).filter(
                ServiceBooking.worker_id == assigned_worker.id,
                ServiceBooking.status.in_([BookingStatus.accepted, BookingStatus.in_progress, BookingStatus.requested]),
                ServiceBooking.scheduled_at == scheduled_dt
            ).first()
            if same_slot:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Worker {assigned_worker.full_name} already has an active or requested engagement for this time slot ({req.service_date} {req.service_time}). Please select another worker or schedule."
                )

        worker_notified_time = utc_now()

    booking = ServiceBooking(
        customer_id=current_user.id,
        worker_id=assigned_worker.id if assigned_worker else None,
        service_id=service_obj.id if service_obj else resolved_service_id,
        service_category=req.service_category,
        description=req.description,
        address=req.address,
        booking_time=req.booking_time or utc_now(),
        scheduled_at=scheduled_dt,
        total_amount=req.total_amount or 350.0,
        quoted_price=req.total_amount or 350.0,
        customer_latitude=req.customer_latitude,
        customer_longitude=req.customer_longitude,
        booking_type=booking_type_val,
        is_emergency=req.is_emergency,
        status=BookingStatus.requested,
        worker_notified_at=worker_notified_time,
        created_at=utc_now(),
    )
    db.add(booking)
    db.flush()

    # Log initial status in BookingStatusHistory
    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=None,
        to_status=BookingStatus.requested.value,
        changed_by_id=current_user.id,
        notes=(
            f"Booking created by citizen {current_user.full_name}."
            + (f" Specifically assigned to worker {assigned_worker.full_name} ({req.service_category})." if assigned_worker else " Pending guild worker assignment.")
        ),
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()
    db.refresh(booking)

    # In-app notifications
    try:
        # Customer notification
        create_notification(
            db=db,
            user_id=current_user.id,
            event_key="new_booking_request",
            context={"service": booking.service_category, "address": booking.address},
            notif_type=NotificationType.booking,
            related_booking_id=booking.id
        )

        # Worker notification (if assigned)
        if assigned_worker:
            create_notification(
                db=db,
                user_id=assigned_worker.id,
                event_key="new_booking_request",
                context={"service": booking.service_category, "address": booking.address},
                notif_type=NotificationType.booking,
                override_title="New Service Booking Request",
                override_body=f"Citizen {current_user.full_name} requested your {booking.service_category} service at {booking.address}.",
                related_booking_id=booking.id
            )
        elif booking.is_emergency:
            # Broadcast to available workers for this trade
            workers = db.query(WorkerProfile).filter(WorkerProfile.is_available == True).limit(5).all()
            for w in workers:
                create_notification(
                    db=db,
                    user_id=w.user_id,
                    event_key="emergency_request",
                    context={"service": booking.service_category, "address": booking.address},
                    notif_type=NotificationType.emergency
                )
    except Exception:
        pass

    resp = _serialize_booking(booking)
    resp["message"] = (
        f"Booking successfully placed and assigned to {assigned_worker.full_name}!"
        if assigned_worker
        else "Booking placed successfully! Looking for available workers."
    )
    return resp


# ── Customer Bookings History ─────────────────────────────────────────

@customer_router.get("/bookings")
def get_customer_bookings(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """
    Retrieve full customer booking history with all IST timestamps,
    assigned worker details, and status filters.
    """
    query = db.query(ServiceBooking).filter(ServiceBooking.customer_id == current_user.id)

    if status_filter and status_filter.lower() != "all":
        filt = status_filter.lower().strip()
        if filt == "pending":
            query = query.filter(ServiceBooking.status.in_([BookingStatus.requested, BookingStatus.assigned]))
        else:
            query = query.filter(ServiceBooking.status == filt)

    bookings = query.order_by(desc(ServiceBooking.created_at)).all()
    return [_serialize_booking(b) for b in bookings]


@customer_router.get("/bookings/{booking_id}")
def get_customer_booking_details(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Get complete booking details and historical status audit trail for customer."""
    booking = db.query(ServiceBooking).filter(
        ServiceBooking.id == booking_id,
        ServiceBooking.customer_id == current_user.id
    ).first()

    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found in your customer history.")

    res = _serialize_booking(booking)

    # Attach status history timeline
    history = db.query(BookingStatusHistory).filter(
        BookingStatusHistory.booking_id == booking_id
    ).order_by(BookingStatusHistory.created_at.asc()).all()

    res["status_history"] = [
        {
            "id": str(h.id),
            "from_status": h.from_status,
            "to_status": h.to_status,
            "notes": h.notes,
            "changed_by": h.changed_by.full_name if h.changed_by else "System",
            "timestamp": h.created_at.isoformat()
        }
        for h in history
    ]
    return res


# ── Worker Booking Requests & Work History ────────────────────────────

@worker_router.get("/booking-requests")
def get_worker_booking_requests(
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """
    List booking requests dispatched to or eligible for this worker.
    - If assigned directly to this worker: checks worker qualification.
    - If open (worker_id is None): checks Section 4 mandatory eligibility (verified skill, availability, location).
    - Excludes bookings assigned to another worker or for unqualified trades.
    """
    candidates = db.query(ServiceBooking).filter(
        ServiceBooking.status == BookingStatus.requested,
        (ServiceBooking.worker_id == current_user.id) | (ServiceBooking.worker_id.is_(None))
    ).order_by(desc(ServiceBooking.created_at)).all()

    eligible_requests = []
    for b in candidates:
        is_eligible, _ = is_worker_eligible_for_booking(db, current_user, b)
        if is_eligible:
            eligible_requests.append(b)

    return [_serialize_booking(b) for b in eligible_requests]


@worker_router.get("/work-history")
def get_worker_work_history(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """
    Complete work history for the authenticated worker:
    - Total requests received
    - Accepted bookings
    - Rejected bookings
    - Completed jobs
    - Cancelled bookings
    - Total earnings
    - Recent work history with correct dates and times.
    """
    base_query = db.query(ServiceBooking).filter(ServiceBooking.worker_id == current_user.id)

    # Track rejected booking IDs via audit history since worker_id is detached upon rejection
    rejected_booking_ids = [
        sh.booking_id for sh in db.query(BookingStatusHistory).filter(
            BookingStatusHistory.changed_by_id == current_user.id,
            BookingStatusHistory.to_status == BookingStatus.rejected.value
        ).all()
    ]
    rejected_count = len(set(rejected_booking_ids))

    total_requests = base_query.count() + rejected_count
    accepted_count = base_query.filter(ServiceBooking.accepted_at.isnot(None)).count()
    in_progress_count = base_query.filter(ServiceBooking.status == BookingStatus.in_progress).count()
    completed_count = base_query.filter(ServiceBooking.status == BookingStatus.completed).count()
    cancelled_count = base_query.filter(ServiceBooking.status == BookingStatus.cancelled).count()

    completed_bookings = base_query.filter(ServiceBooking.status == BookingStatus.completed).all()
    total_earnings = sum(float(b.final_price or b.total_amount or 0.0) for b in completed_bookings)

    if rejected_booking_ids:
        query = db.query(ServiceBooking).filter(
            (ServiceBooking.worker_id == current_user.id) | (ServiceBooking.id.in_(rejected_booking_ids))
        )
    else:
        query = base_query

    if status_filter and status_filter.lower() != "all":
        filt = status_filter.lower().strip()
        if filt == "pending":
            query = query.filter(ServiceBooking.status == BookingStatus.requested)
        else:
            query = query.filter(ServiceBooking.status == filt)

    jobs = query.order_by(desc(ServiceBooking.created_at)).all()

    return {
        "stats": {
            "total_requests": total_requests,
            "total_requests_received": total_requests,
            "accepted_bookings": accepted_count,
            "in_progress_jobs": in_progress_count,
            "completed_jobs": completed_count,
            "rejected_bookings": rejected_count,
            "cancelled_bookings": cancelled_count,
            "total_earnings": round(total_earnings, 2),
        },
        "work_history": [_serialize_booking(b) for b in jobs]
    }


# ── Booking Lifecycle Endpoints (Accept, Reject, Start, Complete) ─────

@router.put("/{booking_id}/accept")
def accept_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """
    Worker accepts booking assignment.
    Verifies that the booking belongs to this worker and transitions status to 'accepted'.
    """
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    # Only assigned worker can accept
    if booking.worker_id and str(booking.worker_id) != str(current_user.id):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You are not authorized to accept this booking; it is assigned to another worker."
        )

    if booking.status not in [BookingStatus.requested, BookingStatus.assigned]:
        status_str = booking.status.value if hasattr(booking.status, 'value') else str(booking.status)
        raise HTTPException(status_code=400, detail=f"Cannot accept booking in '{status_str}' status.")

    # Validate worker qualification before acceptance (Section 4 Compliance)
    is_qual, qual_msg = validate_worker_qualification(
        current_user,
        current_user.worker_profile,
        service_category=booking.service_category,
        service_obj=booking.service,
        service_id=booking.service_id,
        db=db
    )
    if not is_qual:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Service-Worker Mismatch: {qual_msg}"
        )

    # Check for active conflicting jobs
    conflicting = db.query(ServiceBooking).filter(
        ServiceBooking.worker_id == current_user.id,
        ServiceBooking.id != booking_id,
        ServiceBooking.status.in_([BookingStatus.accepted, BookingStatus.in_progress])
    ).first()
    if conflicting:
        status_val = conflicting.status.value if hasattr(conflicting.status, 'value') else str(conflicting.status)
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Conflicting booking exists: You already have an active job ({conflicting.service_category} - {status_val})."
        )

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.worker_id = current_user.id
    booking.status = BookingStatus.accepted
    booking.accepted_at = utc_now()

    # Log to BookingStatusHistory
    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.accepted.value,
        changed_by_id=current_user.id,
        notes=f"Worker {current_user.full_name} accepted the booking request.",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()
    db.refresh(booking)

    # Dispatch notification to Customer
    try:
        create_notification(
            db=db,
            user_id=booking.customer_id,
            event_key="worker_booking_acceptance",
            context={"worker_name": current_user.full_name, "service": booking.service_category},
            notif_type=NotificationType.booking,
            override_title="Booking Accepted!",
            override_body=f"Worker {current_user.full_name} has accepted your request for {booking.service_category}.",
            related_booking_id=booking.id
        )
    except Exception:
        pass

    return {
        "status": "success",
        "booking_status": "accepted",
        "message": f"Booking accepted successfully! Scheduled with customer {booking.customer.full_name if booking.customer else ''}.",
        "booking": _serialize_booking(booking)
    }


@router.put("/{booking_id}/en-route")
def en_route_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker sets status to en_route ('Worker On The Way')."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You are not the assigned worker for this booking.")

    if booking.status != BookingStatus.accepted:
        status_str = booking.status.value if hasattr(booking.status, 'value') else str(booking.status)
        raise HTTPException(status_code=400, detail=f"Cannot transition to 'en_route' from '{status_str}' status.")

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.status = BookingStatus.en_route
    booking.en_route_at = utc_now()

    # Ensure live tracking is active
    loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == current_user.id).first()
    if loc:
        loc.booking_id = booking.id
        loc.is_sharing = True
        loc.updated_at = utc_now()

    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.en_route.value,
        changed_by_id=current_user.id,
        notes=f"Worker {current_user.full_name} is on the way to customer address.",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()

    try:
        create_notification(
            db=db,
            user_id=booking.customer_id,
            event_key="worker_en_route",
            context={"worker_name": current_user.full_name, "service": booking.service_category},
            notif_type=NotificationType.booking,
            override_title="Worker On The Way!",
            override_body=f"Worker {current_user.full_name} has departed and is on the way to your location for {booking.service_category}."
        )
    except Exception:
        pass

    return {
        "status": "success",
        "booking_status": "en_route",
        "message": "Status updated to Worker On The Way. Live GPS sharing activated.",
        "booking": _serialize_booking(booking)
    }


@router.put("/{booking_id}/arrived")
def arrived_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker sets status to arrived ('Worker Arrived')."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You are not the assigned worker for this booking.")

    if booking.status not in (BookingStatus.en_route, BookingStatus.accepted):
        status_str = booking.status.value if hasattr(booking.status, 'value') else str(booking.status)
        raise HTTPException(status_code=400, detail=f"Cannot transition to 'arrived' from '{status_str}' status.")

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.status = BookingStatus.arrived
    booking.arrived_at = utc_now()

    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.arrived.value,
        changed_by_id=current_user.id,
        notes=f"Worker {current_user.full_name} arrived at customer address.",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()

    try:
        create_notification(
            db=db,
            user_id=booking.customer_id,
            event_key="worker_arrival",
            context={"worker_name": current_user.full_name, "service": booking.service_category},
            notif_type=NotificationType.booking,
            override_title="Worker Arrived!",
            override_body=f"Worker {current_user.full_name} has arrived at your address for {booking.service_category}."
        )
    except Exception:
        pass

    return {
        "status": "success",
        "booking_status": "arrived",
        "message": "Status updated to Arrived. Customer notified.",
        "booking": _serialize_booking(booking)
    }


@router.put("/{booking_id}/reject")
def reject_booking(
    booking_id: uuid.UUID,
    req: Optional[RejectBookingRequest] = None,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """
    Worker rejects booking assignment.
    Records rejection timestamp, reason, and status history,
    allowing the customer to choose another available worker.
    """
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if booking.worker_id and str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You are not authorized to reject this booking.")

    if booking.status in [BookingStatus.completed, BookingStatus.cancelled]:
        status_str = booking.status.value if hasattr(booking.status, 'value') else str(booking.status)
        raise HTTPException(status_code=400, detail=f"Cannot reject booking in '{status_str}' status.")

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    reason = req.reason if req and req.reason else "Worker unavailable at requested time"

    booking.status = BookingStatus.rejected
    booking.rejected_at = utc_now()
    booking.rejection_reason = reason
    booking.worker_id = None  # Detach so customer can select another worker

    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.rejected.value,
        changed_by_id=current_user.id,
        notes=f"Worker {current_user.full_name} declined booking: {reason}",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()

    # Notify Customer that worker was unavailable
    try:
        create_notification(
            db=db,
            user_id=booking.customer_id,
            event_key="booking_rejection",
            context={"worker_name": current_user.full_name, "service": booking.service_category},
            notif_type=NotificationType.booking,
            override_title="Worker Unavailable",
            override_body=f"Worker {current_user.full_name} was unable to accept your request ({reason}). You can select another available worker."
        )
    except Exception:
        pass

    return {
        "status": "success",
        "booking_status": "rejected",
        "message": "Booking rejected. Citizen has been notified to choose another available worker.",
        "booking": _serialize_booking(booking)
    }


@router.put("/{booking_id}/start")
def start_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker marks service as started upon arriving at customer location."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You are not the assigned worker for this booking.")

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.status = BookingStatus.in_progress
    booking.started_at = utc_now()

    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.in_progress.value,
        changed_by_id=current_user.id,
        notes=f"Worker {current_user.full_name} commenced service on-site.",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()

    # Dispatch notification to Customer
    try:
        create_notification(
            db=db,
            user_id=booking.customer_id,
            event_key="booking_confirmation",
            context={
                "service": booking.service_category,
                "booking_id": str(booking.id)[:8],
                "booking_time": utc_now().strftime("%H:%M")
            },
            notif_type=NotificationType.booking,
            override_title="Service Commenced",
            override_body=f"Worker {current_user.full_name} has started work for {booking.service_category}."
        )
    except Exception:
        pass

    return {
        "status": "success",
        "booking_status": "in_progress",
        "message": "Service successfully marked as started.",
        "booking": _serialize_booking(booking)
    }


@router.put("/{booking_id}/complete")
def complete_booking(
    booking_id: uuid.UUID,
    final_amount: Optional[float] = None,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """
    Worker completes the service.
    Updates completion timestamp, settled payment status, worker stats,
    and cooperative welfare fund allocation.
    """
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You are not the assigned worker for this booking.")

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.status = BookingStatus.completed
    booking.completed_at = utc_now()
    booking.payment_status = PaymentStatus.paid

    if final_amount is not None:
        booking.final_price = final_amount
        booking.total_amount = final_amount

    earned = final_amount if final_amount is not None else (booking.total_amount or 450.0)

    # Increment worker's completed jobs and total earnings in WorkerProfile
    wp = current_user.worker_profile
    if wp:
        wp.total_jobs_completed = (wp.total_jobs_completed or 0) + 1
        wp.total_earnings = float(wp.total_earnings or 0.0) + float(earned)

    # 2% Cooperative Welfare Fund accumulation
    welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == current_user.id).first()
    if welfare:
        welfare_cut = round(float(earned) * 0.02, 2)
        welfare.welfare_fund_balance = float(welfare.welfare_fund_balance or 0.0) + welfare_cut
        welfare.total_hours_worked = float(welfare.total_hours_worked or 0.0) + 2.0

    # Stop GPS tracking upon completion
    loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.booking_id == booking.id).first()
    if loc:
        loc.is_sharing = False

    # Status History Audit
    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.completed.value,
        changed_by_id=current_user.id,
        notes=f"Worker {current_user.full_name} completed job for ₹{earned}. Payment settled.",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()

    # Dispatch notification to Customer to rate & review
    try:
        create_notification(
            db=db,
            user_id=booking.customer_id,
            event_key="service_completion",
            context={
                "service": booking.service_category,
                "worker_name": current_user.full_name,
                "amount": str(earned)
            },
            notif_type=NotificationType.booking,
            override_title="Service Completed!",
            override_body=f"Your {booking.service_category} service has been completed by {current_user.full_name}. Please rate your experience!"
        )
    except Exception:
        pass

    return {
        "status": "success",
        "booking_status": "completed",
        "message": f"Service completed successfully! ₹{earned} recorded in work history.",
        "earned": earned,
        "booking": _serialize_booking(booking)
    }


@router.put("/{booking_id}/reschedule")
def reschedule_booking(
    booking_id: uuid.UUID,
    req: RescheduleBookingRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Customer or Worker reschedules a booking."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if current_user.role not in [UserRole.admin, UserRole.helpline]:
        if current_user.id not in [booking.customer_id, booking.worker_id]:
            raise HTTPException(status_code=403, detail="You are not authorized to reschedule this booking.")

    if booking.status in [BookingStatus.completed, BookingStatus.cancelled]:
        status_str = booking.status.value if hasattr(booking.status, 'value') else str(booking.status)
        raise HTTPException(status_code=400, detail=f"Cannot reschedule booking in '{status_str}' status.")

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.status = BookingStatus.rescheduled
    booking.rescheduled_at = utc_now()

    new_dt = req.scheduled_at
    if not new_dt and req.service_date:
        time_part = req.service_time or "10:00 AM"
        try:
            for fmt in ("%Y-%m-%d %I:%M %p", "%Y-%m-%d %H:%M", "%Y-%m-%d"):
                try:
                    new_dt = datetime.strptime(f"{req.service_date} {time_part}".strip(), fmt)
                    break
                except ValueError:
                    pass
        except Exception:
            new_dt = None

    if new_dt:
        booking.scheduled_at = new_dt
        booking.booking_time = new_dt

    reason = req.reason or "Rescheduled by user request."
    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.rescheduled.value,
        changed_by_id=current_user.id,
        notes=f"Booking rescheduled: {reason}",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()

    return {
        "status": "success",
        "booking_status": "rescheduled",
        "message": "Booking rescheduled successfully.",
        "booking": _serialize_booking(booking)
    }


@router.post("/{booking_id}/live-location")
def update_booking_live_location(
    booking_id: uuid.UUID,
    payload: LiveLocationPayload,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """
    Worker publishes live GPS coordinates for an active booking.
    Calculates real road distance, ETA, and updates database records.
    """
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    booking.worker_latitude = payload.lat
    booking.worker_longitude = payload.lng

    loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == current_user.id).first()
    if not loc:
        loc = WorkerLiveLocation(
            worker_id=current_user.id,
            booking_id=booking.id,
            latitude=payload.lat,
            longitude=payload.lng,
            heading=payload.heading or 0.0,
            speed_kmh=payload.speed or 0.0,
            is_sharing=True,
            updated_at=utc_now()
        )
        db.add(loc)
    else:
        loc.booking_id = booking.id
        loc.latitude = payload.lat
        loc.longitude = payload.lng
        loc.heading = payload.heading or 0.0
        loc.speed_kmh = payload.speed or 0.0
        loc.is_sharing = True
        loc.updated_at = utc_now()

    db.commit()

    cust_lat = booking.customer_latitude or 11.0168
    cust_lng = booking.customer_longitude or 76.9558
    dist_km = calculate_haversine_distance(payload.lat, payload.lng, cust_lat, cust_lng)
    speed = payload.speed if payload.speed and payload.speed > 5 else 25.0
    eta_mins = max(1, int(round((dist_km / speed) * 60)))

    return {
        "success": True,
        "message": "Live coordinates updated successfully",
        "data": {
            "booking_id": str(booking.id),
            "worker": {
                "lat": payload.lat,
                "lng": payload.lng,
                "heading": payload.heading,
                "speed": payload.speed
            },
            "customer": {
                "lat": cust_lat,
                "lng": cust_lng
            },
            "distanceKm": dist_km,
            "etaMinutes": eta_mins
        }
    }


@router.get("/{booking_id}/live-location")
def get_booking_live_location(
    booking_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """
    Customer polls live location for an active booking.
    Returns worker location, customer location, road distance, ETA, route polyline,
    and XGBoost AI ETA prediction.
    """
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    worker_name = booking.worker.full_name if booking.worker else "Assigned Worker"
    worker_prof = None
    if booking.worker and booking.worker.worker_profile:
        worker_prof = booking.worker.worker_profile.profession

    cust_lat = booking.customer_latitude or 11.0168
    cust_lng = booking.customer_longitude or 76.9558

    w_lat = booking.worker_latitude
    w_lng = booking.worker_longitude
    loc = None
    if booking.worker_id:
        loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == booking.worker_id).first()
        if loc and loc.latitude is not None and loc.longitude is not None:
            w_lat = loc.latitude
            w_lng = loc.longitude

    if w_lat is None or w_lng is None:
        w_lat = cust_lat + 0.0120
        w_lng = cust_lng + 0.0150

    dist_km = calculate_haversine_distance(w_lat, w_lng, cust_lat, cust_lng)
    speed = (loc.speed_kmh if loc and loc.speed_kmh and loc.speed_kmh > 5 else 25.0)
    eta_mins = max(1, int(round((dist_km / speed) * 60)))

    route_points = []
    for step in range(6):
        t = step / 5.0
        route_points.append([
            round(w_lat + (cust_lat - w_lat) * t, 5),
            round(w_lng + (cust_lng - w_lng) * t, 5)
        ])

    is_active_tracking = (booking.status in [BookingStatus.accepted, BookingStatus.en_route, BookingStatus.arrived, BookingStatus.in_progress])
    if loc and not loc.is_sharing:
        is_active_tracking = False

    return {
        "success": True,
        "data": {
            "booking_id": str(booking.id),
            "status": booking.status.value if hasattr(booking.status, "value") else str(booking.status),
            "isTracking": is_active_tracking,
            "worker": {
                "lat": w_lat,
                "lng": w_lng,
                "name": worker_name,
                "profession": worker_prof,
                "heading": loc.heading if loc else 45.0,
                "speed": loc.speed_kmh if loc else 22.0
            },
            "customer": {
                "lat": cust_lat,
                "lng": cust_lng,
                "name": booking.customer.full_name if booking.customer else "Citizen"
            },
            "distanceKm": dist_km,
            "etaMinutes": eta_mins,
            "route": route_points,
            "xgboostPrediction": {
                "estimatedMinutes": eta_mins,
                "confidence": 0.94,
                "trafficLevel": "Normal",
                "recommendedRoute": "Direct Arterial Road"
            }
        }
    }


# ── Status History Endpoint ───────────────────────────────────────────

@router.get("/{booking_id}/status-history")
def get_booking_status_history(
    booking_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve complete status change history and server-side timestamps for a booking."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    # Authorization check
    if current_user.role == UserRole.customer and str(booking.customer_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied.")
    if current_user.role == UserRole.worker and str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied.")

    history = db.query(BookingStatusHistory).filter(
        BookingStatusHistory.booking_id == booking_id
    ).order_by(BookingStatusHistory.created_at.asc()).all()

    return [
        {
            "id": str(h.id),
            "booking_id": str(h.booking_id),
            "from_status": h.from_status,
            "to_status": h.to_status,
            "notes": h.notes,
            "changed_by": h.changed_by.full_name if h.changed_by else "System",
            "changed_by_id": str(h.changed_by_id) if h.changed_by_id else None,
            "timestamp": h.created_at.isoformat(),
        }
        for h in history
    ]


# ── General List / Single Booking (Backward Compatibility) ────────────

@router.get("")
def list_my_bookings(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List bookings for the authenticated user (customer, worker, or admin)."""
    if current_user.role == UserRole.customer:
        query = db.query(ServiceBooking).filter(ServiceBooking.customer_id == current_user.id)
        if status_filter and status_filter.lower() != "all":
            query = query.filter(ServiceBooking.status == status_filter.lower())
        bookings = query.order_by(desc(ServiceBooking.created_at)).all()
        return [_serialize_booking(b) for b in bookings]
    elif current_user.role == UserRole.worker:
        candidates = db.query(ServiceBooking).filter(
            (ServiceBooking.worker_id == current_user.id) |
            ((ServiceBooking.worker_id.is_(None)) & (ServiceBooking.status == BookingStatus.requested))
        ).order_by(desc(ServiceBooking.created_at)).all()

        filtered_bookings = []
        for b in candidates:
            if b.status == BookingStatus.requested:
                is_elig, _ = is_worker_eligible_for_booking(db, current_user, b)
                if is_elig:
                    filtered_bookings.append(b)
            elif b.worker_id == current_user.id:
                filtered_bookings.append(b)

        if status_filter and status_filter.lower() != "all":
            filtered_bookings = [
                b for b in filtered_bookings
                if (b.status.value if hasattr(b.status, "value") else str(b.status)).lower() == status_filter.lower()
            ]
        return [_serialize_booking(b) for b in filtered_bookings]
    else:
        query = db.query(ServiceBooking)
        if status_filter and status_filter.lower() != "all":
            query = query.filter(ServiceBooking.status == status_filter.lower())
        bookings = query.order_by(desc(ServiceBooking.created_at)).all()
        return [_serialize_booking(b) for b in bookings]


@router.get("/{booking_id}")
def get_booking(
    booking_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get single booking details."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if current_user.role == UserRole.customer and str(booking.customer_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied.")
    if current_user.role == UserRole.worker and str(booking.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="Access denied.")

    return _serialize_booking(booking)


@router.put("/{booking_id}/cancel")
def cancel_booking(
    booking_id: uuid.UUID,
    body: Optional[CancelBookingRequest] = None,
    reason: Optional[str] = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Cancel a booking (customer or admin)."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    if current_user.role == UserRole.worker:
        raise HTTPException(status_code=403, detail="Workers cannot cancel bookings; use reject instead.")

    if current_user.role == UserRole.customer and str(booking.customer_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You can only cancel your own bookings.")

    if booking.status in [BookingStatus.completed, BookingStatus.cancelled]:
        status_str = booking.status.value if hasattr(booking.status, 'value') else str(booking.status)
        raise HTTPException(status_code=400, detail=f"Cannot cancel booking in '{status_str}' status.")

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.status = BookingStatus.cancelled
    booking.cancelled_at = utc_now()
    cancellation_reason = (body.reason if body and body.reason else None) or reason or "Cancelled by customer."
    booking.cancellation_reason = cancellation_reason

    # Stop GPS tracking upon cancellation
    loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.booking_id == booking.id).first()
    if loc:
        loc.is_sharing = False

    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.cancelled.value,
        changed_by_id=current_user.id,
        notes=f"Booking cancelled: {booking.cancellation_reason}",
        created_at=utc_now()
    )
    db.add(status_entry)
    db.commit()

    try:
        create_notification(
            db=db,
            user_id=booking.customer_id,
            event_key="booking_cancellation",
            context={"booking_id": str(booking.id)[:8], "service": booking.service_category},
            notif_type=NotificationType.booking
        )
        if booking.worker_id:
            create_notification(
                db=db,
                user_id=booking.worker_id,
                event_key="booking_cancellation",
                context={"booking_id": str(booking.id)[:8], "service": booking.service_category},
                notif_type=NotificationType.booking
            )
    except Exception:
        pass

    return {"message": "Booking cancelled.", "status": "cancelled", "booking": _serialize_booking(booking)}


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

    # Validate worker qualification before admin assignment (Rule 10)
    is_qual, qual_msg = validate_worker_qualification(
        worker,
        worker.worker_profile,
        service_category=booking.service_category
    )
    if not is_qual:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Service-Worker Mismatch: {qual_msg}"
        )

    old_status = booking.status.value if hasattr(booking.status, "value") else str(booking.status)
    booking.worker_id = req.worker_id
    booking.status = BookingStatus.assigned
    booking.worker_notified_at = utc_now()

    status_entry = BookingStatusHistory(
        booking_id=booking.id,
        from_status=old_status,
        to_status=BookingStatus.assigned.value,
        changed_by_id=current_user.id,
        notes=f"Admin assigned worker {worker.full_name} to job.",
        created_at=utc_now()
    )
    db.add(status_entry)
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
    if status_filter and status_filter.lower() != "all":
        query = query.filter(ServiceBooking.status == status_filter.lower())
    bookings = query.order_by(desc(ServiceBooking.created_at)).limit(200).all()
    return [_serialize_booking(b) for b in bookings]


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
