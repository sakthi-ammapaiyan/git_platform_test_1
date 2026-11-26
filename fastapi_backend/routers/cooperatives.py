"""
Sakthi Seva – Cooperative Management System Router (Phase 3)
Manages district-level cooperative societies, worker membership enrollment,
cooperative performance metrics, and apex federation-level analytics.
"""
import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import func

try:
    from database import get_db
    from models import (
        User, UserRole, CooperativeSociety, WorkerProfile,
        ServiceBooking, Payment, BookingStatus
    )
    from auth_middleware import get_current_user, require_roles
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, UserRole, CooperativeSociety, WorkerProfile,
        ServiceBooking, Payment, BookingStatus
    )
    from fastapi_backend.auth_middleware import get_current_user, require_roles

router = APIRouter(prefix="/api/cooperatives", tags=["Cooperative Management"])


# ── Pydantic Request / Response Schemas ────────────────────────────────

class CooperativeCreate(BaseModel):
    registration_number: str = Field(..., example="TN/CBE/CS-401")
    name: str = Field(..., example="Coimbatore District Labour Cooperative Society Ltd.")
    district: str = Field(..., example="Coimbatore")
    state: str = Field("Tamil Nadu", example="Tamil Nadu")
    address: Optional[str] = "124, Dr. Nanjappa Road, Gandhipuram, Coimbatore"
    president_name: Optional[str] = "K. Ramanathan"
    secretary_name: Optional[str] = "S. Murugesan"
    contact_phone: Optional[str] = "0422-2233445"
    contact_email: Optional[str] = "cbe.labour.coop@tn.gov.in"
    commission_rate: float = Field(5.0, ge=1.0, le=20.0)
    welfare_fund_rate: float = Field(3.0, ge=1.0, le=10.0)


class CooperativeUpdate(BaseModel):
    name: Optional[str] = None
    address: Optional[str] = None
    president_name: Optional[str] = None
    secretary_name: Optional[str] = None
    contact_phone: Optional[str] = None
    contact_email: Optional[str] = None
    commission_rate: Optional[float] = None
    welfare_fund_rate: Optional[float] = None
    is_active: Optional[bool] = None


class WorkerEnrollment(BaseModel):
    worker_id: uuid.UUID
    cooperative_id: uuid.UUID
    membership_number: Optional[str] = None


# ── 1. Cooperative Societies Registration & Directory ─────────────────

@router.get("")
def list_cooperative_societies(
    district: Optional[str] = Query(None),
    db: Session = Depends(get_db)
):
    """List all registered Labour Contract Cooperative Societies in the platform."""
    query = db.query(CooperativeSociety).filter(CooperativeSociety.is_active == True)
    if district:
        query = query.filter(CooperativeSociety.district.ilike(f"%{district}%"))

    coops = query.order_by(CooperativeSociety.created_at.asc()).all()

    # Pre-seed if catalog is completely empty
    if db.query(CooperativeSociety).count() == 0:
        default_societies = [
            CooperativeSociety(
                registration_number="TN/CBE/CS-401",
                name="Coimbatore District Labour Cooperative Society Ltd.",
                district="Coimbatore",
                state="Tamil Nadu",
                address="124, Dr. Nanjappa Road, Gandhipuram, Coimbatore - 641018",
                president_name="K. Ramanathan",
                secretary_name="S. Murugesan",
                contact_phone="0422-2233445",
                contact_email="cbe.coop@sakthiseva.in",
                commission_rate=5.0,
                welfare_fund_rate=3.0,
                total_workers=45
            ),
            CooperativeSociety(
                registration_number="TN/MDU/CS-208",
                name="Madurai Central Cooperative Labour Contract Society",
                district="Madurai",
                state="Tamil Nadu",
                address="52, West Veli Street, Madurai - 625001",
                president_name="P. Thangavel",
                secretary_name="V. Selvaraj",
                contact_phone="0452-2345678",
                contact_email="mdu.coop@sakthiseva.in",
                commission_rate=5.0,
                welfare_fund_rate=3.0,
                total_workers=38
            ),
            CooperativeSociety(
                registration_number="TN/CHN/CS-105",
                name="Greater Chennai Metropolis Workers Cooperative Federation",
                district="Chennai",
                state="Tamil Nadu",
                address="18, Rajaji Salai, George Town, Chennai - 600001",
                president_name="M. Arumugam",
                secretary_name="K. Meenakshi",
                contact_phone="044-25341234",
                contact_email="chn.coop@sakthiseva.in",
                commission_rate=6.0,
                welfare_fund_rate=3.0,
                total_workers=85
            ),
            CooperativeSociety(
                registration_number="TN/TRZ/CS-312",
                name="Tiruchirappalli District Skilled Technicians Cooperative Union",
                district="Tiruchirappalli",
                state="Tamil Nadu",
                address="45, Bharathidasan Salai, Cantonment, Tiruchirappalli - 620001",
                president_name="A. Balasubramanian",
                secretary_name="R. Soundararajan",
                contact_phone="0431-2412345",
                contact_email="trichy.coop@sakthiseva.in",
                commission_rate=5.0,
                welfare_fund_rate=3.0,
                total_workers=32
            )
        ]
        db.add_all(default_societies)
        db.commit()
        coops = default_societies

    return [
        {
            "id": str(c.id),
            "registration_number": c.registration_number,
            "name": c.name,
            "district": c.district,
            "state": c.state,
            "address": c.address,
            "president_name": c.president_name,
            "secretary_name": c.secretary_name,
            "contact_phone": c.contact_phone,
            "contact_email": c.contact_email,
            "commission_rate": c.commission_rate,
            "welfare_fund_rate": c.welfare_fund_rate,
            "total_workers": c.total_workers,
            "is_active": c.is_active,
            "created_at": c.created_at
        }
        for c in coops
    ]


@router.post("")
def register_cooperative_society(
    req: CooperativeCreate,
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Register a new district or municipal cooperative society."""
    existing = db.query(CooperativeSociety).filter(
        CooperativeSociety.registration_number == req.registration_number
    ).first()
    if existing:
        raise HTTPException(
            status_code=409,
            detail=f"Cooperative Society with registration number '{req.registration_number}' is already registered."
        )

    coop = CooperativeSociety(
        registration_number=req.registration_number,
        name=req.name,
        district=req.district,
        state=req.state,
        address=req.address,
        president_name=req.president_name,
        secretary_name=req.secretary_name,
        contact_phone=req.contact_phone,
        contact_email=req.contact_email,
        commission_rate=req.commission_rate,
        welfare_fund_rate=req.welfare_fund_rate
    )
    db.add(coop)
    db.commit()
    db.refresh(coop)

    return {
        "status": "success",
        "cooperative_id": str(coop.id),
        "registration_number": coop.registration_number,
        "message": f"Cooperative Society '{coop.name}' successfully registered."
    }


@router.get("/{coop_id}")
def get_cooperative_details(
    coop_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """Retrieve full profile and administration details of a cooperative society."""
    c = db.query(CooperativeSociety).filter(CooperativeSociety.id == coop_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Cooperative Society not found.")

    return {
        "id": str(c.id),
        "registration_number": c.registration_number,
        "name": c.name,
        "district": c.district,
        "state": c.state,
        "address": c.address,
        "president_name": c.president_name,
        "secretary_name": c.secretary_name,
        "contact_phone": c.contact_phone,
        "contact_email": c.contact_email,
        "commission_rate": c.commission_rate,
        "welfare_fund_rate": c.welfare_fund_rate,
        "total_workers": c.total_workers,
        "is_active": c.is_active,
        "created_at": c.created_at
    }


# ── 2. Worker Membership & Cooperative Allocation ─────────────────────

@router.post("/workers/enroll")
def enroll_worker_in_cooperative(
    req: WorkerEnrollment,
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Enroll a verified worker into a specific district cooperative society."""
    coop = db.query(CooperativeSociety).filter(CooperativeSociety.id == req.cooperative_id).first()
    if not coop:
        raise HTTPException(status_code=404, detail="Cooperative Society not found.")

    worker_profile = db.query(WorkerProfile).filter(WorkerProfile.user_id == req.worker_id).first()
    if not worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    membership_no = req.membership_number or f"{coop.registration_number}/W-{str(req.worker_id)[:6]}"
    worker_profile.cooperative_member_id = membership_no

    # Increment cooperative workers count
    coop.total_workers = (coop.total_workers or 0) + 1
    db.commit()

    return {
        "status": "success",
        "worker_id": str(req.worker_id),
        "cooperative_name": coop.name,
        "membership_number": membership_no,
        "message": f"Worker successfully enrolled in {coop.name}."
    }


# ── 3. Cooperative Performance Reports ────────────────────────────────

@router.get("/{coop_id}/performance")
def get_cooperative_performance(
    coop_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """
    Generate performance report for a specific cooperative society:
    Total jobs, gross turnover, cooperative commission retained, and welfare funds collected.
    """
    coop = db.query(CooperativeSociety).filter(CooperativeSociety.id == coop_id).first()
    if not coop:
        raise HTTPException(status_code=404, detail="Cooperative Society not found.")

    # Calculate metrics
    completed_jobs = db.query(ServiceBooking).filter(ServiceBooking.status == BookingStatus.completed).count()
    gross_turnover = db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "paid").scalar()

    coop_commission = round(float(gross_turnover) * (coop.commission_rate / 100.0), 2)
    welfare_pool = round(float(gross_turnover) * (coop.welfare_fund_rate / 100.0), 2)
    worker_payouts = round(float(gross_turnover) - coop_commission - welfare_pool, 2)

    return {
        "status": "success",
        "cooperative_id": str(coop.id),
        "registration_number": coop.registration_number,
        "cooperative_name": coop.name,
        "district": coop.district,
        "total_enrolled_workers": coop.total_workers,
        "total_jobs_completed": completed_jobs,
        "financial_summary": {
            "gross_turnover": float(gross_turnover),
            "cooperative_commission_retained": coop_commission,
            "welfare_fund_collected": welfare_pool,
            "worker_net_payouts": max(0, worker_payouts),
            "currency": "INR"
        }
    }


# ── 4. Federation-Level Apex Analytics ────────────────────────────────

@router.get("/federation/analytics")
def get_federation_analytics(
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """
    Apex Labour Cooperative Federation overview across all districts:
    Cross-society KPIs, aggregate service revenues, and statewide welfare coverage.
    """
    total_societies = db.query(CooperativeSociety).filter(CooperativeSociety.is_active == True).count()
    total_workers = db.query(WorkerProfile).count()
    total_bookings = db.query(ServiceBooking).count()
    total_revenue = db.query(func.coalesce(func.sum(Payment.amount), 0)).filter(Payment.status == "paid").scalar()

    societies = db.query(CooperativeSociety).all()
    breakdown = [
        {
            "name": s.name,
            "district": s.district,
            "registered_workers": s.total_workers,
            "commission_rate": f"{s.commission_rate}%",
            "welfare_rate": f"{s.welfare_fund_rate}%"
        }
        for s in societies
    ]

    return {
        "status": "success",
        "federation_name": "Tamil Nadu Labour Cooperative Services Federation (TN-LCSF)",
        "total_affiliated_societies": total_societies,
        "total_registered_workers": total_workers,
        "statewide_completed_bookings": total_bookings,
        "aggregate_gross_turnover": float(total_revenue),
        "district_breakdown": breakdown
    }
