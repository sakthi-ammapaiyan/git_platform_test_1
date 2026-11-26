"""
Reviews Router – Rating and feedback system.
"""
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import func
from typing import Optional

try:
    from database import get_db
    from models import Review, ServiceBooking, WorkerProfile, User, UserRole, BookingStatus
    from auth_middleware import get_current_user, require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import Review, ServiceBooking, WorkerProfile, User, UserRole, BookingStatus
    from fastapi_backend.auth_middleware import get_current_user, require_roles

router = APIRouter(prefix="/api/reviews", tags=["Reviews & Ratings"])


class ReviewCreate(BaseModel):
    booking_id: uuid.UUID
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = None


class WorkerReplyRequest(BaseModel):
    reply: str = Field(..., min_length=1, max_length=1000)


@router.post("", status_code=status.HTTP_201_CREATED)
def create_review(
    req: ReviewCreate,
    current_user: User = Depends(require_roles([UserRole.customer])),
    db: Session = Depends(get_db),
):
    """Customer submits a rating and review after a completed booking."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == req.booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")
    if str(booking.customer_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You can only review your own bookings.")
    if booking.status != BookingStatus.completed:
        raise HTTPException(status_code=400, detail="You can only review completed bookings.")

    existing = db.query(Review).filter(Review.booking_id == req.booking_id).first()
    if existing:
        raise HTTPException(status_code=409, detail="Review already submitted for this booking.")

    if not booking.worker_id:
        raise HTTPException(status_code=400, detail="No worker assigned to this booking.")

    review = Review(
        booking_id=req.booking_id,
        customer_id=current_user.id,
        worker_id=booking.worker_id,
        rating=req.rating,
        comment=req.comment,
        is_flagged=req.rating <= 2,
    )
    db.add(review)

    # Update worker average rating
    worker_profile = db.query(WorkerProfile).join(User).filter(User.id == booking.worker_id).first()
    if worker_profile:
        avg = db.query(func.avg(Review.rating)).filter(Review.worker_id == booking.worker_id).scalar()
        worker_profile.average_rating = round(float(avg or 0), 2)

    db.commit()
    db.refresh(review)
    return {
        "id": str(review.id),
        "rating": review.rating,
        "message": "Review submitted successfully. Thank you for your feedback!"
    }


@router.get("/worker/{worker_user_id}")
def get_worker_reviews(
    worker_user_id: uuid.UUID,
    db: Session = Depends(get_db),
):
    """Get all reviews for a specific worker."""
    reviews = (
        db.query(Review)
        .filter(Review.worker_id == worker_user_id)
        .order_by(Review.created_at.desc())
        .all()
    )
    return [
        {
            "id": str(r.id),
            "rating": r.rating,
            "comment": r.comment,
            "worker_reply": r.worker_reply,
            "customer_name": r.booking.customer.full_name if r.booking else None,
            "service_category": r.booking.service_category if r.booking else None,
            "created_at": r.created_at,
        }
        for r in reviews
    ]


@router.get("/my-reviews")
def get_my_reviews(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get reviews given by or received by the current user."""
    if current_user.role == UserRole.customer:
        reviews = db.query(Review).filter(Review.customer_id == current_user.id).all()
    elif current_user.role == UserRole.worker:
        reviews = db.query(Review).filter(Review.worker_id == current_user.id).all()
    else:
        reviews = db.query(Review).all()

    return [
        {
            "id": str(r.id),
            "booking_id": str(r.booking_id),
            "rating": r.rating,
            "comment": r.comment,
            "worker_reply": r.worker_reply,
            "is_flagged": r.is_flagged,
            "created_at": r.created_at,
        }
        for r in reviews
    ]


@router.post("/{review_id}/reply")
def worker_reply_to_review(
    review_id: uuid.UUID,
    req: WorkerReplyRequest,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker replies to a customer review."""
    review = db.query(Review).filter(Review.id == review_id).first()
    if not review:
        raise HTTPException(status_code=404, detail="Review not found.")
    if str(review.worker_id) != str(current_user.id):
        raise HTTPException(status_code=403, detail="You can only reply to reviews about your services.")
    review.worker_reply = req.reply
    db.commit()
    return {"message": "Reply added successfully."}

