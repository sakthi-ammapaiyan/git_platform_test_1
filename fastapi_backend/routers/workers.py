"""
Workers Router – Worker profile management, digital ID card, skill passport,
training portal, availability calendar, smart earnings, and live location tracking.
"""
import uuid
from datetime import datetime, date, timedelta
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from sqlalchemy import desc, func
from typing import Optional, List, Dict, Any
import math

try:
    from database import get_db
    from models import (
        User, WorkerProfile, WorkerWelfare, UserRole, VerificationStatus,
        WorkerTrainingCourse, WorkerCourseEnrollment, WorkerLeaveCalendar,
        WorkerBadge, WorkerLiveLocation, ServiceBooking, BookingStatus,
        Payment, Service, WorkerSkill, Skill, ServiceSkillMapping, NotificationType
    )
    from auth_middleware import get_current_user, require_roles
    from services.matching_service import validate_worker_qualification, resolve_eligible_professions
    from services.notification_service import notify_users_by_role
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import (
        User, WorkerProfile, WorkerWelfare, UserRole, VerificationStatus,
        WorkerTrainingCourse, WorkerCourseEnrollment, WorkerLeaveCalendar,
        WorkerBadge, WorkerLiveLocation, ServiceBooking, BookingStatus,
        Payment, Service, WorkerSkill, Skill, ServiceSkillMapping, NotificationType
    )
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.matching_service import validate_worker_qualification, resolve_eligible_professions
    from fastapi_backend.services.notification_service import notify_users_by_role

router = APIRouter(prefix="/api/workers", tags=["Workers"])


# ── Schemas ───────────────────────────────────────────────────────────

class AvailabilityUpdate(BaseModel):
    is_available: bool


class LocationUpdate(BaseModel):
    latitude: float
    longitude: float


class LiveLocationUpdate(BaseModel):
    latitude: float
    longitude: float
    heading: Optional[float] = 0.0
    speed_kmh: Optional[float] = 0.0
    is_sharing: bool = True
    booking_id: Optional[uuid.UUID] = None


class ProfileUpdate(BaseModel):
    skills_description: Optional[str] = None
    service_categories: Optional[List[str]] = None
    experience_years: Optional[int] = None
    service_area: Optional[str] = None
    service_radius_km: Optional[float] = None
    certificate_details: Optional[str] = None
    profile_photo_url: Optional[str] = None
    cooperative_member_id: Optional[str] = None


class LeaveCreate(BaseModel):
    leave_date: date
    leave_type: str = Field("personal", description="holiday | sick_leave | personal")
    reason: Optional[str] = None


class WorkingHoursUpdate(BaseModel):
    working_hours: Dict[str, Any]


class CourseProgressUpdate(BaseModel):
    progress_percent: int = Field(..., ge=0, le=100)
    quiz_score: Optional[float] = None


class SkillPassportVerify(BaseModel):
    passport_tier: str
    safety_compliance_score: float
    practical_assessments: List[Dict[str, Any]]
    verified_tools_kit: List[str]


class AddWorkerSkillRequest(BaseModel):
    skill_name: str = Field(..., min_length=2, max_length=100)
    skill_id: Optional[uuid.UUID] = None
    experience_years: int = Field(default=0, ge=0, le=50)
    certificate_url: Optional[str] = None
    assessment_notes: Optional[str] = None


class UpdateCertificateRequest(BaseModel):
    certificate_url: Optional[str] = None
    practical_assessment_request: Optional[bool] = False
    notes: Optional[str] = None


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


# ── Existing Endpoints (Preserved) ────────────────────────────────────

@router.get("/by-category/{category}")
def get_workers_by_category(
    category: str,
    db: Session = Depends(get_db)
):
    """Retrieve verified and available workers strictly qualified for a specific service category."""
    query = (
        db.query(WorkerProfile)
        .join(User)
        .filter(
            WorkerProfile.verification_status == VerificationStatus.approved,
            User.is_active == True
        )
    )
    workers = query.all()
    results = []
    for wp in workers:
        is_qual, _ = validate_worker_qualification(wp.user, wp, service_category=category, db=db)
        if is_qual:
            results.append({
                "worker_id": str(wp.user_id),
                "user_id": str(wp.user_id),
                "worker_profile_id": str(wp.id),
                "full_name": wp.user.full_name,
                "phone_number": wp.user.phone_number,
                "profession": wp.profession or (wp.service_categories[0] if wp.service_categories else "Artisan"),
                "service_categories": wp.service_categories,
                "skills_description": wp.skills_description,
                "verified_skills": wp.verified_skills or [],
                "experience_years": wp.experience_years,
                "service_area": wp.service_area,
                "profile_photo_url": wp.profile_photo_url,
                "average_rating": float(wp.average_rating or 4.8),
                "total_jobs_completed": int(wp.total_jobs_completed or 0),
                "is_available": bool(wp.is_available),
                "cooperative_member_id": wp.cooperative_member_id,
                "digital_id_number": wp.digital_id_number,
                "distance_km": 2.5,
                "matching_score": 0.95
            })
    results.sort(key=lambda x: (x["is_available"], x["average_rating"]), reverse=True)
    return results


@router.get("/by-service/{service_id}")
def get_workers_by_service(
    service_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """Retrieve verified workers qualified specifically for a Service ID."""
    svc = db.query(Service).filter(Service.id == service_id).first()
    if not svc:
        raise HTTPException(status_code=404, detail="Service not found.")

    query = (
        db.query(WorkerProfile)
        .join(User)
        .filter(
            WorkerProfile.verification_status == VerificationStatus.approved,
            User.is_active == True
        )
    )
    workers = query.all()
    results = []
    for wp in workers:
        is_qual, _ = validate_worker_qualification(wp.user, wp, service_category=svc.category, service_obj=svc, service_id=svc.id, db=db)
        if is_qual:
            results.append({
                "worker_id": str(wp.user_id),
                "user_id": str(wp.user_id),
                "worker_profile_id": str(wp.id),
                "full_name": wp.user.full_name,
                "phone_number": wp.user.phone_number,
                "profession": wp.profession or (wp.service_categories[0] if wp.service_categories else "Artisan"),
                "service_categories": wp.service_categories,
                "skills_description": wp.skills_description,
                "verified_skills": wp.verified_skills or [],
                "experience_years": wp.experience_years,
                "service_area": wp.service_area,
                "profile_photo_url": wp.profile_photo_url,
                "average_rating": float(wp.average_rating or 4.8),
                "total_jobs_completed": int(wp.total_jobs_completed or 0),
                "is_available": bool(wp.is_available),
                "cooperative_member_id": wp.cooperative_member_id,
                "digital_id_number": wp.digital_id_number,
                "distance_km": 2.5,
                "matching_score": 0.95
            })
    results.sort(key=lambda x: (x["is_available"], x["average_rating"]), reverse=True)
    return results


@router.get("/nearby")
def find_nearby_workers(
    latitude: Optional[float] = Query(None, description="Customer latitude"),
    longitude: Optional[float] = Query(None, description="Customer longitude"),
    category: Optional[str] = Query(None, description="Service category filter"),
    radius_km: float = Query(25.0, description="Search radius in km"),
    db: Session = Depends(get_db),
):
    """Find nearby available workers sorted by AI matching score."""
    lat = latitude if latitude is not None else 11.0168
    lon = longitude if longitude is not None else 76.9558

    query = (
        db.query(WorkerProfile)
        .join(User)
        .filter(
            WorkerProfile.verification_status == VerificationStatus.approved,
            WorkerProfile.is_available == True,
            User.is_active == True,
        )
    )
    workers = query.all()

    results = []
    for wp in workers:
        if category:
            categories = wp.service_categories if isinstance(wp.service_categories, list) else []
            if category.lower() not in [c.lower() for c in categories]:
                continue

        w_lat = wp.latitude if wp.latitude is not None else lat
        w_lon = wp.longitude if wp.longitude is not None else lon
        dist = _haversine_distance(lat, lon, w_lat, w_lon)
        if dist > radius_km:
            continue

        distance_score = max(0, 1 - (dist / radius_km))
        rating_score = (wp.average_rating or 0) / 5.0
        experience_score = min(1.0, (wp.experience_years or 0) / 10.0)
        jobs_score = min(1.0, (wp.total_jobs_completed or 0) / 50.0)

        matching_score = round(
            0.30 * distance_score +
            0.25 * rating_score +
            0.20 * experience_score +
            0.25 * jobs_score,
            3
        )

        results.append({
            "worker_id": str(wp.user_id),
            "user_id": str(wp.user_id),
            "worker_profile_id": str(wp.id),
            "full_name": wp.user.full_name,
            "phone_number": wp.user.phone_number,
            "service_categories": wp.service_categories,
            "skills_description": wp.skills_description,
            "experience_years": wp.experience_years,
            "service_area": wp.service_area,
            "profile_photo_url": wp.profile_photo_url,
            "average_rating": wp.average_rating,
            "total_jobs_completed": wp.total_jobs_completed,
            "distance_km": round(dist, 2),
            "matching_score": matching_score,
            "is_available": wp.is_available,
            "cooperative_member_id": wp.cooperative_member_id,
            "digital_id_number": wp.digital_id_number,
        })

    results.sort(key=lambda x: x["matching_score"], reverse=True)
    return results


@router.put("/availability")
def update_availability(
    req: AvailabilityUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Toggle worker's availability for incoming bookings."""
    wp = current_user.worker_profile
    if not wp:
        raise HTTPException(status_code=404, detail="Worker profile not found.")
    wp.is_available = req.is_available
    db.commit()
    return {"message": f"Availability updated to {'Online' if req.is_available else 'Offline'}."}


@router.put("/location")
def update_location(
    req: LocationUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Update worker's base GPS location."""
    wp = current_user.worker_profile
    if not wp:
        raise HTTPException(status_code=404, detail="Worker profile not found.")
    wp.latitude = req.latitude
    wp.longitude = req.longitude
    db.commit()
    return {"message": "Location updated successfully."}


@router.put("/profile")
def update_worker_profile(
    req: ProfileUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Update worker profile information."""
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


class WelfareClaimRequest(BaseModel):
    claim_type: str
    amount: float
    description: str


@router.post("/welfare/claim")
def submit_welfare_claim(
    req: WelfareClaimRequest,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db),
):
    """Worker submits a claim for welfare board benefits or emergency aid."""
    welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == current_user.id).first()
    if not welfare:
        raise HTTPException(
            status_code=400,
            detail="Worker is not enrolled in the Cooperative Welfare Fund. Please contact cooperative admin."
        )

    claim_id = f"CLM-{uuid.uuid4().hex[:8].upper()}"
    return {
        "status": "submitted",
        "claim_id": claim_id,
        "worker_id": str(current_user.id),
        "claim_type": req.claim_type,
        "amount": req.amount,
        "policy_number": welfare.insurance_policy_number,
        "submitted_at": datetime.utcnow().isoformat(),
        "message": f"Welfare claim #{claim_id} for ₹{req.amount} has been successfully submitted to the Cooperative Welfare Board."
    }


# ── PHASE 5: ADVANCED WORKER FEATURES ─────────────────────────────────

# 1. Worker Digital ID Card
@router.get("/{worker_id}/digital-id")
def get_worker_digital_id(
    worker_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """
    Generate and retrieve official Sakthi Seva Digital Worker ID Card with QR verification payload.
    """
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker or not worker.worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    wp = worker.worker_profile
    welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == worker.id).first()
    badges = db.query(WorkerBadge).filter(WorkerBadge.worker_id == worker.id).all()

    # Generate Digital ID if not set
    if not wp.digital_id_number:
        wp.digital_id_number = f"SS-WKR-2026-{str(worker.id)[:4].upper()}"
        db.commit()

    qr_payload = (
        f"https://sakthiseva.in/verify?id={wp.digital_id_number}&worker={worker.full_name}&role=Worker&status={wp.verification_status.value}"
    )

    return {
        "digital_id_number": wp.digital_id_number,
        "worker_id": str(worker.id),
        "full_name": worker.full_name,
        "phone_number": worker.phone_number,
        "profile_photo_url": wp.profile_photo_url,
        "service_categories": wp.service_categories or ["General"],
        "experience_years": wp.experience_years or 1,
        "cooperative_society": wp.cooperative_member_id or "Tamil Nadu Labour Cooperative Federation",
        "verification_status": wp.verification_status.value if hasattr(wp.verification_status, 'value') else wp.verification_status,
        "average_rating": wp.average_rating or 5.0,
        "total_jobs_completed": wp.total_jobs_completed or 0,
        "insurance_policy_number": welfare.insurance_policy_number if welfare else "SS-WLF-2026",
        "badges": [{"title": b.badge_title, "icon": b.badge_icon} for b in badges],
        "qr_verification_url": qr_payload,
        "issued_at": wp.created_at.strftime("%Y-%m-%d"),
        "valid_until": "2027-12-31"
    }


# 2. Worker Skill Passport
@router.get("/{worker_id}/skill-passport")
def get_worker_skill_passport(
    worker_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """
    Retrieve comprehensive digital Skill Passport detailing verified skills,
    practical assessments, safety ratings, and completed training.
    """
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker or not worker.worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    wp = worker.worker_profile
    enrollments = (
        db.query(WorkerCourseEnrollment)
        .filter(WorkerCourseEnrollment.worker_id == worker_id, WorkerCourseEnrollment.status == "completed")
        .all()
    )

    passport_data = wp.skill_passport_data or {
        "passport_tier": "Silver Certified Technician",
        "cooperative_society": "Coimbatore Urban Guild Co-op",
        "safety_compliance_score": 95.0,
        "practical_assessments": [
            {"skill": "Fundamental Diagnostics", "score": "A", "evaluated_by": "Co-op Board", "date": "2026-01-10"}
        ],
        "verified_tools_kit": ["Basic Toolkit", "Safety Goggles", "Voltage Detector"]
    }

    return {
        "worker_id": str(worker.id),
        "full_name": worker.full_name,
        "passport_tier": passport_data.get("passport_tier", "Certified Artisan"),
        "cooperative_society": passport_data.get("cooperative_society", "Tamil Nadu Cooperative Federation"),
        "safety_compliance_score": passport_data.get("safety_compliance_score", 95.0),
        "practical_assessments": passport_data.get("practical_assessments", []),
        "verified_tools_kit": passport_data.get("verified_tools_kit", []),
        "completed_training_certifications": [
            {
                "course_title": e.course.title if e.course else "Safety Course",
                "completed_at": e.completed_at.strftime("%Y-%m-%d") if e.completed_at else "2026-02-01",
                "quiz_score": e.quiz_score or 90.0,
                "certificate_id": e.certificate_id or f"SS-CERT-{e.id}"
            }
            for e in enrollments
        ],
        "total_jobs_completed": wp.total_jobs_completed or 0,
        "average_rating": wp.average_rating or 5.0
    }


@router.post("/{worker_id}/skill-passport/verify")
def verify_worker_skill_passport(
    worker_id: uuid.UUID,
    req: SkillPassportVerify,
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db)
):
    """Authorized Cooperative Officer updates practical assessment and skills verification."""
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker or not worker.worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    wp = worker.worker_profile
    wp.skill_passport_data = {
        "passport_tier": req.passport_tier,
        "cooperative_society": wp.cooperative_member_id or "Tamil Nadu Labour Co-op",
        "safety_compliance_score": req.safety_compliance_score,
        "practical_assessments": req.practical_assessments,
        "verified_tools_kit": req.verified_tools_kit,
        "verified_by_officer": current_admin.full_name,
        "verified_at": datetime.utcnow().strftime("%Y-%m-%d")
    }
    db.commit()
    return {"status": "success", "message": "Worker skill passport updated and certified."}


# 3. Training & Learning Portal
@router.get("/training/courses")
def list_training_courses(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    """Retrieve available training courses with worker enrollment status."""
    courses = db.query(WorkerTrainingCourse).all()
    user_enrollments = {}
    if current_user.role == UserRole.worker:
        enrs = db.query(WorkerCourseEnrollment).filter(WorkerCourseEnrollment.worker_id == current_user.id).all()
        for e in enrs:
            user_enrollments[e.course_id] = e

    results = []
    for c in courses:
        enr = user_enrollments.get(c.id)
        results.append({
            "id": str(c.id),
            "title": c.title,
            "title_ta": c.title_ta,
            "category": c.category,
            "description": c.description,
            "video_url": c.video_url,
            "duration_minutes": c.duration_minutes,
            "is_mandatory_safety": c.is_mandatory_safety,
            "skills_awarded": c.skills_awarded or [],
            "badge_name": c.badge_name,
            "enrollment_status": enr.status if enr else "not_enrolled",
            "progress_percent": enr.progress_percent if enr else 0,
            "quiz_score": enr.quiz_score if enr else None
        })
    return results


@router.post("/training/courses/{course_id}/enroll")
def enroll_in_course(
    course_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Enroll authenticated worker in a training course."""
    course = db.query(WorkerTrainingCourse).filter(WorkerTrainingCourse.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Training course not found.")

    existing = db.query(WorkerCourseEnrollment).filter(
        WorkerCourseEnrollment.worker_id == current_user.id,
        WorkerCourseEnrollment.course_id == course_id
    ).first()
    if existing:
        return {"status": "success", "message": "Already enrolled in this course.", "enrollment_id": str(existing.id)}

    enr = WorkerCourseEnrollment(
        worker_id=current_user.id,
        course_id=course_id,
        status="in_progress",
        progress_percent=10
    )
    db.add(enr)
    db.commit()
    db.refresh(enr)
    return {"status": "success", "message": f"Successfully enrolled in '{course.title}'!", "enrollment_id": str(enr.id)}


@router.put("/training/courses/{course_id}/progress")
def update_course_progress(
    course_id: uuid.UUID,
    req: CourseProgressUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Update training module progress and record assessment score."""
    enr = db.query(WorkerCourseEnrollment).filter(
        WorkerCourseEnrollment.worker_id == current_user.id,
        WorkerCourseEnrollment.course_id == course_id
    ).first()
    if not enr:
        raise HTTPException(status_code=404, detail="Enrollment record not found. Please enroll first.")

    enr.progress_percent = req.progress_percent
    if req.quiz_score is not None:
        enr.quiz_score = req.quiz_score

    if req.progress_percent >= 100:
        enr.status = "completed"
        enr.completed_at = datetime.utcnow()
        enr.certificate_id = f"SS-CERT-2026-{uuid.uuid4().hex[:6].upper()}"

        # Award badge if course specifies one
        course = db.query(WorkerTrainingCourse).filter(WorkerTrainingCourse.id == course_id).first()
        if course and course.badge_name:
            b_exist = db.query(WorkerBadge).filter(
                WorkerBadge.worker_id == current_user.id,
                WorkerBadge.badge_title == course.badge_name
            ).first()
            if not b_exist:
                db.add(WorkerBadge(
                    worker_id=current_user.id,
                    badge_code=course.badge_name.lower().replace(" ", "_"),
                    badge_title=course.badge_name,
                    badge_icon="award",
                    category="training"
                ))

    db.commit()
    return {
        "status": "success",
        "progress_percent": enr.progress_percent,
        "is_completed": enr.status == "completed",
        "certificate_id": enr.certificate_id,
        "message": "Progress recorded."
    }


# 4. Smart Earnings Analytics & Breakdown
@router.get("/my-earnings-analytics")
def get_detailed_earnings_analytics(
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """
    Comprehensive financial earnings dashboard for workers showing daily, weekly,
    and monthly breakdowns, platform commission (5%), welfare deduction (2%), and net payout.
    """
    wp = current_user.worker_profile
    if not wp:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    bookings = (
        db.query(ServiceBooking)
        .filter(ServiceBooking.worker_id == current_user.id, ServiceBooking.status == BookingStatus.completed)
        .order_by(desc(ServiceBooking.completed_at))
        .all()
    )

    total_gross = float(wp.total_earnings or sum(float(b.final_price or b.quoted_price or 350.0) for b in bookings) or 0.0)
    coop_commission = round(total_gross * 0.05, 2)
    welfare_fund_cut = round(total_gross * 0.02, 2)
    net_earnings = round(total_gross - coop_commission - welfare_fund_cut, 2)

    # Weekly and monthly slices
    today = datetime.utcnow().date()
    seven_days_ago = datetime.utcnow() - timedelta(days=7)
    thirty_days_ago = datetime.utcnow() - timedelta(days=30)

    weekly_bookings = [b for b in bookings if b.completed_at and b.completed_at >= seven_days_ago]
    monthly_bookings = [b for b in bookings if b.completed_at and b.completed_at >= thirty_days_ago]

    weekly_gross = sum(float(b.final_price or b.quoted_price or 350.0) for b in weekly_bookings)
    monthly_gross = sum(float(b.final_price or b.quoted_price or 350.0) for b in monthly_bookings)

    return {
        "summary": {
            "total_gross_inr": total_gross,
            "cooperative_commission_inr": coop_commission,
            "welfare_contribution_inr": welfare_fund_cut,
            "net_earnings_inr": net_earnings,
            "total_completed_jobs": len(bookings),
            "pending_payout_inr": round(weekly_gross * 0.93, 2)
        },
        "periodic": {
            "weekly_gross_inr": round(weekly_gross, 2),
            "weekly_net_inr": round(weekly_gross * 0.93, 2),
            "monthly_gross_inr": round(monthly_gross, 2),
            "monthly_net_inr": round(monthly_gross * 0.93, 2)
        },
        "recent_job_payouts": [
            {
                "booking_id": str(b.id)[:8],
                "service": b.service_category,
                "completed_at": b.completed_at.strftime("%Y-%m-%d %H:%M") if b.completed_at else "N/A",
                "gross_inr": float(b.final_price or b.quoted_price or 350.0),
                "net_inr": round(float(b.final_price or b.quoted_price or 350.0) * 0.93, 2)
            }
            for b in bookings[:10]
        ]
    }


# 5. Availability & Leave Calendar
@router.get("/{worker_id}/calendar")
def get_worker_calendar(
    worker_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """Retrieve working hours and scheduled leave dates for a worker."""
    worker = db.query(User).filter(User.id == worker_id, User.role == UserRole.worker).first()
    if not worker or not worker.worker_profile:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    leaves = (
        db.query(WorkerLeaveCalendar)
        .filter(WorkerLeaveCalendar.worker_id == worker_id)
        .order_by(WorkerLeaveCalendar.leave_date)
        .all()
    )

    return {
        "worker_id": str(worker.id),
        "working_hours": worker.worker_profile.working_hours or {
            "monday": {"start": "08:00", "end": "18:00", "is_working": True},
            "tuesday": {"start": "08:00", "end": "18:00", "is_working": True},
            "wednesday": {"start": "08:00", "end": "18:00", "is_working": True},
            "thursday": {"start": "08:00", "end": "18:00", "is_working": True},
            "friday": {"start": "08:00", "end": "18:00", "is_working": True},
            "saturday": {"start": "08:00", "end": "14:00", "is_working": True},
            "sunday": {"start": "00:00", "end": "00:00", "is_working": False}
        },
        "leaves": [
            {
                "id": str(l.id),
                "leave_date": str(l.leave_date),
                "leave_type": l.leave_type,
                "reason": l.reason
            }
            for l in leaves
        ]
    }


@router.post("/calendar/leave", status_code=status.HTTP_201_CREATED)
def schedule_leave(
    req: LeaveCreate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Schedule a holiday or leave date on the worker's calendar."""
    existing = db.query(WorkerLeaveCalendar).filter(
        WorkerLeaveCalendar.worker_id == current_user.id,
        WorkerLeaveCalendar.leave_date == req.leave_date
    ).first()
    if existing:
        return {"status": "success", "message": "Leave already recorded for this date."}

    leave = WorkerLeaveCalendar(
        worker_id=current_user.id,
        leave_date=req.leave_date,
        leave_type=req.leave_type,
        reason=req.reason
    )
    db.add(leave)
    db.commit()
    return {"status": "success", "message": f"Leave scheduled for {req.leave_date}."}


@router.delete("/calendar/leave/{leave_id}")
def cancel_leave(
    leave_id: uuid.UUID,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Remove a scheduled leave date."""
    leave = db.query(WorkerLeaveCalendar).filter(
        WorkerLeaveCalendar.id == leave_id,
        WorkerLeaveCalendar.worker_id == current_user.id
    ).first()
    if not leave:
        raise HTTPException(status_code=404, detail="Leave record not found.")

    db.delete(leave)
    db.commit()
    return {"status": "success", "message": "Leave date cancelled."}


@router.put("/calendar/working-hours")
def update_working_hours(
    req: WorkingHoursUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Configure weekly working days and hours."""
    wp = current_user.worker_profile
    if not wp:
        raise HTTPException(status_code=404, detail="Worker profile not found.")

    wp.working_hours = req.working_hours
    db.commit()
    return {"status": "success", "message": "Working hours updated successfully."}


# 6. Live Location Tracking
@router.post("/location/live")
def update_live_location(
    req: LiveLocationUpdate,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """Worker streams live GPS coordinates during an active service assignment."""
    loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == current_user.id).first()
    if not loc:
        loc = WorkerLiveLocation(
            worker_id=current_user.id,
            booking_id=req.booking_id,
            latitude=req.latitude,
            longitude=req.longitude,
            heading=req.heading or 0.0,
            speed_kmh=req.speed_kmh or 0.0,
            is_sharing=req.is_sharing,
            updated_at=datetime.utcnow()
        )
        db.add(loc)
    else:
        loc.booking_id = req.booking_id
        loc.latitude = req.latitude
        loc.longitude = req.longitude
        loc.heading = req.heading or 0.0
        loc.speed_kmh = req.speed_kmh or 0.0
        loc.is_sharing = req.is_sharing
        loc.updated_at = datetime.utcnow()

    # Also sync base profile coordinates
    wp = current_user.worker_profile
    if wp:
        wp.latitude = req.latitude
        wp.longitude = req.longitude

    db.commit()
    return {"status": "success", "message": "Live coordinates updated."}


@router.get("/{worker_id}/location/live")
def get_worker_live_location(
    worker_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """Customer or Admin retrieves worker's live location and calculated ETA."""
    loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == worker_id).first()
    if not loc or not loc.is_sharing:
        return {
            "is_live": False,
            "message": "Live location tracking is currently inactive or not shared by worker."
        }

    # Calculate simulated ETA if speed or distance is available
    eta_mins = 15
    if loc.speed_kmh and loc.speed_kmh > 0:
        eta_mins = max(5, int((5.0 / loc.speed_kmh) * 60))

    return {
        "is_live": True,
        "worker_id": str(loc.worker_id),
        "latitude": loc.latitude,
        "longitude": loc.longitude,
        "heading": loc.heading,
        "speed_kmh": loc.speed_kmh,
        "estimated_arrival_minutes": eta_mins,
        "updated_at": loc.updated_at.isoformat()
    }


# 7. Worker Badges
@router.get("/{worker_id}/badges")
def get_worker_badges(
    worker_id: uuid.UUID,
    db: Session = Depends(get_db)
):
    """Retrieve gamification badges awarded to this worker."""
    badges = db.query(WorkerBadge).filter(WorkerBadge.worker_id == worker_id).all()
    return [
        {
            "id": str(b.id),
            "badge_code": b.badge_code,
            "badge_title": b.badge_title,
            "badge_icon": b.badge_icon,
            "category": b.category,
            "awarded_at": b.awarded_at.strftime("%Y-%m-%d")
        }
        for b in badges
    ]


# 8. Worker Multi-Skill Management (Section 2 Compliance)
@router.get("/my-skills")
def get_logged_in_worker_skills(
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """
    Retrieve all registered skills for the authenticated worker.
    Shows each skill's verification status separately (pending, approved, rejected, suspended).
    """
    skills = db.query(WorkerSkill).filter(WorkerSkill.worker_id == current_user.id).all()
    return [
        {
            "id": str(s.id),
            "skill_id": str(s.skill_id) if s.skill_id else None,
            "skill_name": s.skill_name,
            "service_id": str(s.service_id) if s.service_id else None,
            "service_name": s.service.name_en if s.service else None,
            "experience_years": s.experience_years,
            "verification_status": getattr(s, "verification_status", "approved" if s.is_verified else "pending"),
            "is_verified": s.is_verified,
            "certificate_url": s.certificate_url,
            "assessment_record": s.assessment_record,
            "verified_at": s.verified_at.isoformat() if s.verified_at else None,
            "verification_notes": s.verification_notes,
            "created_at": s.created_at.isoformat() if s.created_at else None
        }
        for s in skills
    ]


@router.post("/skills", status_code=status.HTTP_201_CREATED)
def add_worker_skill(
    req: AddWorkerSkillRequest,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """
    Allow worker to register an additional skill.
    New skills start in 'pending' status and are NOT eligible for bookings until Admin verified.
    """
    clean_name = req.skill_name.strip()
    
    # Check if worker already has this skill
    existing = db.query(WorkerSkill).filter(
        WorkerSkill.worker_id == current_user.id,
        func.lower(WorkerSkill.skill_name) == clean_name.lower()
    ).first()
    if existing:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"You have already registered the skill '{clean_name}' (Current status: {existing.verification_status})."
        )

    # Resolve canonical Skill catalog entry
    target_skill = None
    if req.skill_id:
        target_skill = db.query(Skill).filter(Skill.id == req.skill_id).first()
    if not target_skill:
        target_skill = db.query(Skill).filter(func.lower(Skill.skill_name) == clean_name.lower()).first()

    # Resolve associated Service
    target_svc = db.query(Service).filter(
        (func.lower(Service.category) == clean_name.lower()) |
        (func.lower(Service.name_en) == clean_name.lower())
    ).first()

    assessment_data = None
    if req.assessment_notes:
        assessment_data = {
            "practical_assessment_request": True,
            "request_notes": req.assessment_notes,
            "submitted_at": datetime.utcnow().isoformat()
        }

    wp = current_user.worker_profile
    new_skill = WorkerSkill(
        worker_id=current_user.id,
        worker_profile_id=wp.id if wp else None,
        skill_id=target_skill.id if target_skill else None,
        service_id=target_svc.id if target_svc else None,
        skill_name=clean_name,
        experience_years=req.experience_years,
        verification_status="pending",
        is_verified=False,
        certificate_url=req.certificate_url,
        assessment_record=assessment_data,
        verified_at=None
    )
    db.add(new_skill)

    # Also update worker_profile service_categories list to reflect user interests
    if wp:
        cats = list(wp.service_categories or [])
        if clean_name not in cats:
            cats.append(clean_name)
            wp.service_categories = cats

    db.commit()
    db.refresh(new_skill)

    # Notify Admins of new skill verification request
    try:
        notify_users_by_role(
            db=db,
            role=UserRole.admin,
            event_key="worker_verification_request",
            context={
                "worker_name": current_user.full_name,
                "skill_name": clean_name
            },
            notif_type=NotificationType.verification
        )
    except Exception as e:
        print(f"[Worker Skill Notification Warning] {e}")

    return {
        "status": "success",
        "message": f"Skill '{clean_name}' submitted successfully. Pending Admin verification before activating for bookings.",
        "skill": {
            "id": str(new_skill.id),
            "skill_name": new_skill.skill_name,
            "verification_status": new_skill.verification_status,
            "is_verified": False,
            "experience_years": new_skill.experience_years
        }
    }


@router.put("/skills/{worker_skill_id}/certificate")
def update_worker_skill_certificate(
    worker_skill_id: uuid.UUID,
    req: UpdateCertificateRequest,
    current_user: User = Depends(require_roles([UserRole.worker])),
    db: Session = Depends(get_db)
):
    """
    Allow worker to submit certificates or request practical skill assessment for a pending skill.
    """
    skill = db.query(WorkerSkill).filter(
        WorkerSkill.id == worker_skill_id,
        WorkerSkill.worker_id == current_user.id
    ).first()
    if not skill:
        raise HTTPException(status_code=404, detail="Worker skill not found.")

    if req.certificate_url:
        skill.certificate_url = req.certificate_url

    if req.practical_assessment_request:
        curr_assessment = skill.assessment_record or {}
        curr_assessment.update({
            "practical_assessment_request": True,
            "requested_at": datetime.utcnow().isoformat(),
            "notes": req.notes or "Practical assessment requested by worker"
        })
        skill.assessment_record = curr_assessment

    db.commit()
    return {
        "status": "success",
        "message": f"Skill documentation updated for '{skill.skill_name}'. Status remains {skill.verification_status}.",
        "certificate_url": skill.certificate_url,
        "assessment_record": skill.assessment_record
    }
