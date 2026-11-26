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
    from models import Service, User, UserRole
    from auth_middleware import get_current_user, require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import Service, User, UserRole
    from fastapi_backend.auth_middleware import get_current_user, require_roles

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

