"""
Services Router – Service catalog CRUD operations.
"""
from datetime import datetime
import uuid
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import Optional, List
from decimal import Decimal

try:
    from database import get_db
    from models import Service, User, UserRole, WorkerProfile, WorkerSkill
    from auth_middleware import get_current_user, require_roles
    from services.matching_service import validate_worker_qualification, calculate_haversine_distance
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import Service, User, UserRole, WorkerProfile, WorkerSkill
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.matching_service import validate_worker_qualification, calculate_haversine_distance

router = APIRouter(prefix="/api/services", tags=["Service Catalog"])


# ── Schemas ───────────────────────────────────────────────────────────

class ServiceCreate(BaseModel):
    name_en: str
    name_ta: Optional[str] = None
    category: str
    description_en: Optional[str] = None
    description_ta: Optional[str] = None
    icon: Optional[str] = None
    base_price: float = 0


class ServiceUpdate(BaseModel):
    name_en: Optional[str] = None
    name_ta: Optional[str] = None
    category: Optional[str] = None
    description_en: Optional[str] = None
    description_ta: Optional[str] = None
    icon: Optional[str] = None
    base_price: Optional[float] = None
    is_active: Optional[bool] = None


# ── Endpoints ─────────────────────────────────────────────────────────

@router.get("")
def list_services(
    category: Optional[str] = Query(None, description="Filter by category"),
    active_only: bool = Query(True, description="Show only active services"),
    db: Session = Depends(get_db),
):
    """List all available services in the catalog."""
    query = db.query(Service)
    if active_only:
        query = query.filter(Service.is_active == True)
    if category:
        query = query.filter(Service.category == category)
    services = query.order_by(Service.category, Service.name_en).all()
    return [
        {
            "id": str(s.id),
            "name_en": s.name_en,
            "name_ta": s.name_ta,
            "category": s.category,
            "description_en": s.description_en,
            "description_ta": s.description_ta,
            "icon": s.icon,
            "base_price": float(s.base_price),
            "eligible_professions": s.eligible_professions or [],
            "eligible_skills": s.eligible_skills or [],
            "is_active": s.is_active,
        }
        for s in services
    ]


@router.get("/categories")
def list_categories(db: Session = Depends(get_db)):
    """List all unique service categories."""
    categories = db.query(Service.category).distinct().all()
    return [c[0] for c in categories]


@router.get("/{service_id}")
def get_service(service_id: uuid.UUID, db: Session = Depends(get_db)):
    """Get a single service by ID."""
    service = db.query(Service).filter(Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found.")
    return {
        "id": str(service.id),
        "name_en": service.name_en,
        "name_ta": service.name_ta,
        "category": service.category,
        "description_en": service.description_en,
        "description_ta": service.description_ta,
        "icon": service.icon,
        "base_price": float(service.base_price),
        "eligible_professions": service.eligible_professions or [],
        "eligible_skills": service.eligible_skills or [],
        "is_active": service.is_active,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def create_service(
    req: ServiceCreate,
    admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """Create a new service in the catalog (Admin only)."""
    service = Service(
        name_en=req.name_en,
        name_ta=req.name_ta,
        category=req.category,
        description_en=req.description_en,
        description_ta=req.description_ta,
        icon=req.icon,
        base_price=req.base_price,
    )
    db.add(service)
    db.commit()
    db.refresh(service)
    return {"id": str(service.id), "message": "Service created successfully."}


@router.put("/{service_id}")
def update_service(
    service_id: uuid.UUID,
    req: ServiceUpdate,
    admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """Update a service in the catalog (Admin only)."""
    service = db.query(Service).filter(Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found.")
    update_data = req.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(service, field, value)
    db.commit()
    return {"message": "Service updated successfully."}


@router.delete("/{service_id}")
def delete_service(
    service_id: uuid.UUID,
    admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db),
):
    """Soft-delete (deactivate) a service (Admin only)."""
    service = db.query(Service).filter(Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found.")
    service.is_active = False
    db.commit()
    return {"message": "Service deactivated successfully."}


@router.get("/{service_id}/eligible-workers")
def get_eligible_workers_for_service(
    service_id: uuid.UUID,
    customer_lat: Optional[float] = Query(None, description="Customer GPS Latitude"),
    customer_lon: Optional[float] = Query(None, description="Customer GPS Longitude"),
    db: Session = Depends(get_db)
):
    """
    Customer Service Search (Section 5):
    Returns ONLY workers who have the matching verified & approved skill for this service.
    Excludes workers whose skill is pending, unverified, or who belong to a different trade.
    """
    service = db.query(Service).filter(Service.id == service_id).first()
    if not service:
        raise HTTPException(status_code=404, detail="Service not found.")

    workers = db.query(User).filter(
        User.role == UserRole.worker,
        User.is_active == True
    ).all()

    eligible_workers = []
    for u in workers:
        wp = u.worker_profile
        if not wp or not wp.is_available:
            continue

        is_qual, msg = validate_worker_qualification(
            worker_user=u,
            worker_profile=wp,
            service_category=service.category,
            service_obj=service,
            service_id=service.id,
            db=db
        )
        if not is_qual:
            continue

        dist_km = None
        if customer_lat is not None and customer_lon is not None and wp.latitude is not None and wp.longitude is not None:
            dist_km = calculate_haversine_distance(customer_lat, customer_lon, wp.latitude, wp.longitude)

        # Retrieve worker's verified skills list
        v_skills = [
            ws.skill_name for ws in db.query(WorkerSkill).filter(
                WorkerSkill.worker_id == u.id,
                WorkerSkill.verification_status == "approved"
            ).all()
        ]
        if not v_skills and wp.verified_skills:
            v_skills = wp.verified_skills

        eligible_workers.append({
            "worker_id": str(u.id),
            "full_name": u.full_name,
            "profile_photo_url": wp.profile_photo_url or "/images/default-avatar.png",
            "profession": wp.profession or service.eligible_professions[0] if service.eligible_professions else "Professional",
            "verified_skills": v_skills,
            "experience_years": wp.experience_years,
            "average_rating": wp.average_rating,
            "total_jobs_completed": wp.total_jobs_completed,
            "is_available": wp.is_available,
            "service_area": wp.service_area,
            "distance_km": dist_km,
            "digital_id_number": wp.digital_id_number
        })

    # Sort by rating descending or distance if available
    if customer_lat is not None:
        eligible_workers.sort(key=lambda w: (w["distance_km"] if w["distance_km"] is not None else 999.0))
    else:
        eligible_workers.sort(key=lambda w: w["average_rating"], reverse=True)

    return {
        "service_id": str(service.id),
        "service_name": service.name_en,
        "category": service.category,
        "eligible_workers_count": len(eligible_workers),
        "workers": eligible_workers
    }

