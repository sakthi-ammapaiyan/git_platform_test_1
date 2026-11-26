"""
Sakthi Seva – Worker Welfare Management Router (Phase 3)
Handles worker insurance, welfare benefits, application tracking, emergency contacts,
and grievance redressal with administrative approval workflows.
"""
import uuid
from datetime import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, Query, status
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

try:
    from database import get_db
    from models import (
        User, UserRole, WorkerWelfare, WelfareBenefit, WelfareApplication,
        WorkerGrievance, WorkerProfile, AuditLog, NotificationType
    )
    from auth_middleware import get_current_user, require_roles
    from services.notification_service import create_notification
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, UserRole, WorkerWelfare, WelfareBenefit, WelfareApplication,
        WorkerGrievance, WorkerProfile, AuditLog, NotificationType
    )
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.notification_service import create_notification

router = APIRouter(prefix="/api/welfare", tags=["Worker Welfare Management"])


# ── Pydantic Request / Response Schemas ────────────────────────────────

class EmergencyContactUpdate(BaseModel):
    emergency_contact_name: str
    emergency_contact_phone: str
    emergency_contact_relationship: str
    blood_group: Optional[str] = None


class InsuranceInfoUpdate(BaseModel):
    insurance_policy_number: str
    insurance_provider: str
    policy_expiry_date: Optional[datetime] = None


class BenefitCreate(BaseModel):
    name: str
    code: str
    description: str
    max_amount: float = 10000.0
    eligibility_criteria: str


class WelfareApplicationCreate(BaseModel):
    benefit_type: str
    amount_requested: float = Field(..., gt=0)
    reason: str
    document_url: Optional[str] = None


class WelfareApplicationDecision(BaseModel):
    status: str = Field(..., example="approved")  # approved, rejected, disbursed
    amount_approved: Optional[float] = None
    admin_remarks: Optional[str] = None


class GrievanceCreate(BaseModel):
    category: str = Field(..., example="wage_dispute")
    subject: str
    description: str
    booking_id: Optional[uuid.UUID] = None


class GrievanceResolution(BaseModel):
    status: str = Field(..., example="resolved")  # in_investigation, resolved, rejected
    resolution_notes: str


# ── 1. Worker Welfare Profile & Emergency Contacts ─────────────────────

@router.get("/profile")
def get_my_welfare_profile(
    current_user: User = Depends(require_roles([UserRole.worker, UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Retrieve welfare profile, insurance details, and emergency contacts for the worker."""
    welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == current_user.id).first()
    if not welfare:
        # Auto-initialize welfare profile if not already present
        welfare = WorkerWelfare(
            worker_id=current_user.id,
            insurance_policy_number=f"TNGIG-{str(current_user.phone_number)[-6:]}-MED",
            insurance_provider="Tamil Nadu Gig Workers Welfare Board / United India Insurance",
            insurance_status="active",
            welfare_fund_balance=1500.0,
            safety_kit_issued=True
        )
        db.add(welfare)
        db.commit()
        db.refresh(welfare)

    return {
        "id": str(welfare.id),
        "worker_id": str(welfare.worker_id),
        "worker_name": current_user.full_name,
        "phone_number": current_user.phone_number,
        "insurance_policy_number": welfare.insurance_policy_number,
        "insurance_provider": welfare.insurance_provider,
        "insurance_status": welfare.insurance_status,
        "policy_expiry_date": welfare.policy_expiry_date,
        "welfare_fund_balance": float(welfare.welfare_fund_balance or 0),
        "total_hours_worked": float(welfare.total_hours_worked or 0),
        "emergency_contact_name": welfare.emergency_contact_name,
        "emergency_contact_phone": welfare.emergency_contact_phone,
        "emergency_contact_relationship": welfare.emergency_contact_relationship,
        "blood_group": welfare.blood_group,
        "safety_kit_issued": welfare.safety_kit_issued,
        "updated_at": welfare.updated_at
    }


@router.put("/emergency-contact")
def update_emergency_contact(
    req: EmergencyContactUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Update worker's emergency contact information and blood group."""
    welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == current_user.id).first()
    if not welfare:
        welfare = WorkerWelfare(worker_id=current_user.id)
        db.add(welfare)

    welfare.emergency_contact_name = req.emergency_contact_name
    welfare.emergency_contact_phone = req.emergency_contact_phone
    welfare.emergency_contact_relationship = req.emergency_contact_relationship
    if req.blood_group:
        welfare.blood_group = req.blood_group

    db.commit()
    return {"status": "success", "message": "Emergency contact updated successfully."}


@router.get("/workers/{worker_id}")
def get_worker_welfare_by_admin(
    worker_id: uuid.UUID,
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Admin endpoint to inspect a specific worker's welfare and safety details."""
    welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == worker_id).first()
    worker = db.query(User).filter(User.id == worker_id).first()
    if not worker:
        raise HTTPException(status_code=404, detail="Worker user not found.")

    return {
        "worker_id": str(worker.id),
        "worker_name": worker.full_name,
        "phone_number": worker.phone_number,
        "welfare": {
            "insurance_policy_number": welfare.insurance_policy_number if welfare else "Not Registered",
            "insurance_status": welfare.insurance_status if welfare else "pending",
            "welfare_fund_balance": float(welfare.welfare_fund_balance or 0) if welfare else 0,
            "emergency_contact_name": welfare.emergency_contact_name if welfare else None,
            "emergency_contact_phone": welfare.emergency_contact_phone if welfare else None,
            "safety_kit_issued": welfare.safety_kit_issued if welfare else False,
        }
    }


# ── 2. Welfare Benefits Catalog ───────────────────────────────────────

@router.get("/benefits")
def list_welfare_benefits(db: Session = Depends(get_db)):
    """List all available cooperative welfare schemes and benefits."""
    benefits = db.query(WelfareBenefit).filter(WelfareBenefit.is_active == True).all()
    if db.query(WelfareBenefit).count() == 0:
        # Seed default welfare schemes if catalog is empty
        default_benefits = [
            WelfareBenefit(
                name="Accident & Disability Cover",
                code="ACC_COVER",
                description="Cooperative insurance protection up to ₹2,00,000 for work-related accidental injuries.",
                max_amount=200000.0,
                eligibility_criteria="Minimum 15 completed service jobs with 4.0+ rating."
            ),
            WelfareBenefit(
                name="Children Education Scholarship",
                code="CHILD_EDU",
                description="Annual grant for school/college tuition fees for children of active cooperative workers.",
                max_amount=15000.0,
                eligibility_criteria="Active membership for 6+ months in the district cooperative society."
            ),
            WelfareBenefit(
                name="Safety Gear & Tool Replacement Subsidy",
                code="TOOL_SUBSIDY",
                description="50% reimbursement for safety boots, insulated tools, voltage testers, and PPE gear.",
                max_amount=5000.0,
                eligibility_criteria="Annual safety audit compliance."
            ),
            WelfareBenefit(
                name="Emergency Medical Relief Grant",
                code="MED_RELIEF",
                description="Immediate financial aid for critical medical treatments and hospitalization.",
                max_amount=25000.0,
                eligibility_criteria="Doctor prescription and valid hospital admission proof."
            ),
            WelfareBenefit(
                name="Maternity & Paternity Assistance",
                code="MATERNITY",
                description="Lump-sum cooperative allowance for childbirth and prenatal care.",
                max_amount=12000.0,
                eligibility_criteria="Government birth certificate verification."
            )
        ]
        db.add_all(default_benefits)
        db.commit()
        benefits = default_benefits

    return [
        {
            "id": str(b.id),
            "name": b.name,
            "code": b.code,
            "description": b.description,
            "max_amount": float(b.max_amount),
            "eligibility_criteria": b.eligibility_criteria,
            "is_active": b.is_active
        }
        for b in benefits
    ]


@router.post("/benefits")
def create_welfare_benefit(
    req: BenefitCreate,
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Admin adds a new welfare benefit scheme to the cooperative catalog."""
    benefit = WelfareBenefit(
        name=req.name,
        code=req.code.upper(),
        description=req.description,
        max_amount=req.max_amount,
        eligibility_criteria=req.eligibility_criteria
    )
    db.add(benefit)
    db.commit()
    db.refresh(benefit)
    return {"status": "success", "benefit_id": str(benefit.id), "message": "Benefit scheme added successfully."}


# ── 3. Welfare Application Tracking ───────────────────────────────────

@router.post("/applications")
def apply_for_welfare(
    req: WelfareApplicationCreate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Worker submits a new welfare application."""
    app = WelfareApplication(
        worker_id=current_user.id,
        benefit_type=req.benefit_type,
        amount_requested=req.amount_requested,
        reason=req.reason,
        document_url=req.document_url,
        status="pending"
    )
    db.add(app)
    db.commit()
    db.refresh(app)

    # Trigger notification
    create_notification(
        db=db,
        user_id=current_user.id,
        event_key="worker_welfare_update",
        context={"benefit_type": req.benefit_type, "status": "Submitted / Pending Review"}
    )

    return {
        "status": "success",
        "application_id": str(app.id),
        "message": "Welfare application submitted successfully. Review will be completed within 48 hours."
    }


@router.get("/applications")
def list_welfare_applications(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    List welfare applications:
    - Workers only see their own applications.
    - Admins see applications across their cooperative.
    """
    query = db.query(WelfareApplication)
    if current_user.role == UserRole.worker:
        query = query.filter(WelfareApplication.worker_id == current_user.id)
    elif current_user.role not in [UserRole.admin, UserRole.helpline]:
        raise HTTPException(status_code=403, detail="Unauthorized access to welfare applications.")

    if status_filter:
        query = query.filter(WelfareApplication.status == status_filter)

    applications = query.order_by(WelfareApplication.submitted_at.desc()).all()
    return [
        {
            "id": str(a.id),
            "worker_id": str(a.worker_id),
            "worker_name": a.worker.full_name if a.worker else "Cooperative Member",
            "benefit_type": a.benefit_type,
            "amount_requested": float(a.amount_requested),
            "amount_approved": float(a.amount_approved or 0),
            "reason": a.reason,
            "document_url": a.document_url,
            "status": a.status,
            "admin_remarks": a.admin_remarks,
            "submitted_at": a.submitted_at,
            "reviewed_at": a.reviewed_at
        }
        for a in applications
    ]


@router.put("/applications/{app_id}/decision")
def decide_welfare_application(
    app_id: uuid.UUID,
    req: WelfareApplicationDecision,
    current_admin: User = Depends(require_roles([UserRole.admin])),
    db: Session = Depends(get_db)
):
    """Admin reviews, approves, rejects or marks a welfare application as disbursed."""
    app = db.query(WelfareApplication).filter(WelfareApplication.id == app_id).first()
    if not app:
        raise HTTPException(status_code=404, detail="Welfare application not found.")

    app.status = req.status
    if req.amount_approved is not None:
        app.amount_approved = req.amount_approved
    app.admin_remarks = req.admin_remarks
    app.reviewed_at = datetime.utcnow()

    # If disbursed, credit worker welfare balance or deduct from cooperative pool
    if req.status == "disbursed" and req.amount_approved:
        welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == app.worker_id).first()
        if welfare:
            welfare.welfare_fund_balance = (welfare.welfare_fund_balance or 0) + req.amount_approved

    db.commit()

    # Notify worker of welfare status change
    create_notification(
        db=db,
        user_id=app.worker_id,
        event_key="worker_welfare_update",
        context={"benefit_type": app.benefit_type, "status": req.status.upper()}
    )

    return {
        "status": "success",
        "application_id": str(app.id),
        "decision": req.status,
        "message": f"Welfare application successfully updated to '{req.status}'."
    }


# ── 4. Worker Grievance Submission & Redressal ────────────────────────

@router.post("/grievances")
def submit_grievance(
    req: GrievanceCreate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Worker files a grievance regarding wage dispute, harassment, safety, or ratings."""
    grievance = WorkerGrievance(
        worker_id=current_user.id,
        booking_id=req.booking_id,
        category=req.category,
        subject=req.subject,
        description=req.description,
        status="open"
    )
    db.add(grievance)
    db.commit()
    db.refresh(grievance)

    return {
        "status": "success",
        "grievance_id": str(grievance.id),
        "message": "Grievance submitted successfully. The cooperative safety officer will investigate within 24 hours."
    }


@router.get("/grievances")
def list_grievances(
    status_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """
    List grievances:
    - Workers see their own submitted grievances.
    - Admins and Helpline officers see all open/pending grievances for investigation.
    """
    query = db.query(WorkerGrievance)
    if current_user.role == UserRole.worker:
        query = query.filter(WorkerGrievance.worker_id == current_user.id)
    elif current_user.role not in [UserRole.admin, UserRole.helpline]:
        raise HTTPException(status_code=403, detail="Unauthorized access to grievances.")

    if status_filter:
        query = query.filter(WorkerGrievance.status == status_filter)

    grievances = query.order_by(WorkerGrievance.created_at.desc()).all()
    return [
        {
            "id": str(g.id),
            "worker_id": str(g.worker_id),
            "worker_name": g.worker.full_name if g.worker else "Worker",
            "category": g.category,
            "subject": g.subject,
            "description": g.description,
            "booking_id": str(g.booking_id) if g.booking_id else None,
            "status": g.status,
            "resolution_notes": g.resolution_notes,
            "created_at": g.created_at,
            "resolved_at": g.resolved_at
        }
        for g in grievances
    ]


@router.put("/grievances/{grievance_id}/resolve")
def resolve_grievance(
    grievance_id: uuid.UUID,
    req: GrievanceResolution,
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Admin/Helpline marks grievance as investigated, resolved, or dismissed."""
    g = db.query(WorkerGrievance).filter(WorkerGrievance.id == grievance_id).first()
    if not g:
        raise HTTPException(status_code=404, detail="Grievance record not found.")

    g.status = req.status
    g.resolution_notes = req.resolution_notes
    g.assigned_admin_id = current_admin.id
    if req.status in ["resolved", "rejected"]:
        g.resolved_at = datetime.utcnow()

    db.commit()

    # Notify worker of grievance update
    create_notification(
        db=db,
        user_id=g.worker_id,
        event_key="grievance_status_update",
        context={"subject": g.subject, "status": req.status.upper()}
    )

    return {
        "status": "success",
        "grievance_id": str(g.id),
        "status_updated_to": req.status,
        "message": "Grievance resolution recorded."
    }
