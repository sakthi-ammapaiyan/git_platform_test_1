"""
Workers Router – Worker profile management and availability.
"""
import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, List
import math

try:
    from database import get_db
    from models import User, WorkerProfile, WorkerWelfare, UserRole, VerificationStatus
    from auth_middleware import get_current_user, require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, WorkerProfile, WorkerWelfare, UserRole, VerificationStatus
    from fastapi_backend.auth_middleware import get_current_user, require_roles

router = APIRouter(prefix="/api/workers", tags=["Workers"])


class AvailabilityUpdate(BaseModel):
    is_available: bool


class LocationUpdate(BaseModel):
    latitude: float
    longitude: float


class ProfileUpdate(BaseModel):
    skills_description: Optional[str] = None
    service_categories: Optional[List[str]] = None
    experience_years: Optional[int] = None
    service_area: Optional[str] = None
    service_radius_km: Optional[float] = None
    certificate_details: Optional[str] = None
    profile_photo_url: Optional[str] = None
    cooperative_member_id: Optional[str] = None


def _haversine_distance(lat1, lon1, lat2, lon2):
    """Calculate distance between two GPS points in km."""
    R = 6371  # Earth radius in km
    d_lat = math.radians(lat2 - lat1)
    d_lon = math.radians(lon2 - lon1)
    a = (math.sin(d_lat / 2) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(d_lon / 2) ** 2)
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    return R * c


@router.get("/nearby")
def find_nearby_workers(
    latitude: float = Query(..., description="Customer latitude"),
    longitude: float = Query(..., description="Customer longitude"),
    category: Optional[str] = Query(None, description="Service category filter"),
    radius_km: float = Query(10.0, description="Search radius in km"),
    db: Session = Depends(get_db),
):
    """Find nearby available workers sorted by AI matching score."""
    query = (
        db.query(WorkerProfile)
        .join(User)
        .filter(
            WorkerProfile.verification_status == VerificationStatus.approved,
            WorkerProfile.is_available == True,
            User.is_active == True,
            WorkerProfile.latitude.isnot(None),
            WorkerProfile.longitude.isnot(None),
        )
    )
    workers = query.all()

    results = []
    for wp in workers:
        # Category filter
        if category:
            categories = wp.service_categories if isinstance(wp.service_categories, list) else []
            if category.lower() not in [c.lower() for c in categories]:
                continue

        # Distance calculation (Haversine)
        dist = _haversine_distance(latitude, longitude, wp.latitude, wp.longitude)
        if dist > radius_km:
            continue

        # AI Matching Score
        distance_score = max(0, 1 - (dist / radius_km))
        rating_score = (wp.average_rating or 0) / 5.0
        experience_score = min(1.0, (wp.experience_years or 0) / 10.0)
        jobs_score = min(1.0, (wp.total_jobs_completed or 0) / 50.0)

        matching_score = round(
            0.30 * distance_score +
            0.25 * rating_score +
            0.20 * experience_score +
            0.15 * jobs_score +
            0.10 * 1.0,  # availability bonus
            2
        )

        results.append({
            "worker_profile_id": str(wp.id),
            "user_id": str(wp.user_id),
            "full_name": wp.user.full_name,
            "phone_number": wp.user.phone_number,
            "service_categories": wp.service_categories,
            "experience_years": wp.experience_years,
            "average_rating": wp.average_rating,
            "total_jobs_completed": wp.total_jobs_completed,
            "distance_km": round(dist, 2),
            "matching_score": matching_score,
            "latitude": wp.latitude,
            "longitude": wp.longitude,
            "profile_photo_url": wp.profile_photo_url,
        })

    results.sort(key=lambda x: x["matching_score"], reverse=True)
    return results


@router.put("/availability")
def update_availability(
    req: AvailabilityUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Toggle worker availability status."""
    if not current_user.worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")
    current_user.worker_profile.is_available = req.is_available
    db.commit()
    return {
        "message": f"Availability set to {'Online' if req.is_available else 'Offline'}.",
        "is_available": req.is_available,
    }


@router.put("/location")
def update_location(
    req: LocationUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Update worker's current GPS location."""
    if not current_user.worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")
    current_user.worker_profile.latitude = req.latitude
    current_user.worker_profile.longitude = req.longitude
    db.commit()
    return {"message": "Location updated successfully."}


@router.put("/profile")
def update_worker_profile(
    req: ProfileUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Update worker profile details."""
    wp = current_user.worker_profile
    if not wp:
        raise HTTPException(status_code=404, detail="Worker profile not found.")
    update_data = req.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(wp, field, value)
    db.commit()
    return {"message": "Profile updated successfully."}


@router.get("/my-earnings")
def get_my_earnings(
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Get worker earnings summary."""
    wp = current_user.worker_profile
    if not wp:
        raise HTTPException(status_code=404, detail="Worker profile not found.")
    return {
        "total_earnings": float(wp.total_earnings or 0),
        "total_jobs_completed": wp.total_jobs_completed or 0,
        "average_rating": wp.average_rating or 0,
    }


@router.get("/welfare")
def get_welfare_info(
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Get worker welfare and insurance information."""
    welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == current_user.id).first()
    if not welfare:
        return {
            "insurance_status": "not_enrolled",
            "welfare_fund_balance": 0,
            "total_hours_worked": 0,
            "training_certifications": [],
            "message": "No welfare records found. Contact your cooperative society."
        }
    return {
        "insurance_policy_number": welfare.insurance_policy_number,
        "insurance_provider": welfare.insurance_provider,
        "insurance_status": welfare.insurance_status,
        "welfare_fund_balance": float(welfare.welfare_fund_balance or 0),
        "total_hours_worked": welfare.total_hours_worked or 0,
        "training_certifications": welfare.training_certifications or [],
    }

