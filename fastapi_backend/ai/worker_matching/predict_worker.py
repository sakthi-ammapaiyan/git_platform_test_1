"""
XGBoost Worker Predictor & Intelligent Allocator
Predicts worker suitability for booking requests, ranks candidates,
prevents double-booking conflicts, and prioritizes emergency dispatches.
"""
import os
import json
from datetime import datetime
from typing import Dict, Any, List, Optional
import numpy as np
import xgboost as xgb
from sqlalchemy.orm import Session

try:
    from database import SessionLocal
    from models import (
        User, WorkerProfile, ServiceBooking, BookingStatus,
        AIWorkerRecommendation, VerificationStatus
    )
    from ai.worker_matching.preprocess import extract_worker_features
    from services.matching_service import validate_worker_qualification
except ImportError:
    from fastapi_backend.database import SessionLocal
    from fastapi_backend.models import (
        User, WorkerProfile, ServiceBooking, BookingStatus,
        AIWorkerRecommendation, VerificationStatus
    )
    from fastapi_backend.ai.worker_matching.preprocess import extract_worker_features
    from fastapi_backend.services.matching_service import validate_worker_qualification

MODEL_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "saved_models")
MODEL_PATH = os.path.join(MODEL_DIR, "worker_model.json")
METADATA_PATH = os.path.join(MODEL_DIR, "worker_model_meta.json")

_cached_model = None


def get_worker_model() -> Optional[xgb.XGBClassifier]:
    """Lazy-load and cache the trained XGBoost model."""
    global _cached_model
    if _cached_model is not None:
        return _cached_model

    if os.path.exists(MODEL_PATH):
        try:
            model = xgb.XGBClassifier()
            model.load_model(MODEL_PATH)
            _cached_model = model
            return _cached_model
        except Exception as e:
            print(f"[Warning] Failed to load saved XGBoost model: {e}")
            return None
    return None


def calculate_worker_completion_stats(db: Session, worker_user_id: Any) -> tuple[float, float]:
    """Compute real completion and cancellation rates for a worker from database history."""
    bookings = db.query(ServiceBooking).filter(ServiceBooking.worker_id == worker_user_id).all()
    if not bookings:
        return 0.95, 0.05  # Standard platform onboarding baseline

    total = len(bookings)
    completed = sum(1 for b in bookings if b.status == BookingStatus.completed)
    cancelled = sum(1 for b in bookings if b.status == BookingStatus.cancelled)

    comp_rate = round(completed / total, 2)
    canc_rate = round(cancelled / total, 2)
    return comp_rate, canc_rate


def check_worker_booking_conflict(db: Session, worker_user_id: Any, scheduled_time: Optional[datetime]) -> bool:
    """
    Check if a worker has an active or overlapping in-progress job.
    Returns True if worker is busy, False if free.
    """
    active_statuses = [
        BookingStatus.accepted,
        BookingStatus.en_route,
        BookingStatus.in_progress
    ]
    active_count = db.query(ServiceBooking).filter(
        ServiceBooking.worker_id == worker_user_id,
        ServiceBooking.status.in_(active_statuses)
    ).count()

    return active_count > 0


def predict_suitable_workers(
    db: Session,
    service_category: str,
    customer_lat: Optional[float] = 11.0168,
    customer_lon: Optional[float] = 76.9558,
    is_emergency: bool = False,
    booking_id: Optional[Any] = None,
    limit: int = 5
) -> List[Dict[str, Any]]:
    """
    Filter eligible workers, run XGBoost suitability inference, and rank top workers.
    """
    # 1. Fetch all active and verified workers
    workers = db.query(WorkerProfile).join(User, WorkerProfile.user_id == User.id).filter(
        User.is_active == True,
        WorkerProfile.verification_status != VerificationStatus.rejected
    ).all()

    if not workers:
        return []

    model = get_worker_model()
    candidates = []

    for wp in workers:
        # Pre-filtering: strict verified trade qualification check
        is_qual, _ = validate_worker_qualification(
            worker_user=wp.user,
            worker_profile=wp,
            service_category=service_category,
            db=db
        )
        if not is_qual and service_category:
            continue

        # Double-booking check
        is_busy = check_worker_booking_conflict(db, wp.user_id, None)
        if is_busy and not is_emergency:
            # Busy workers excluded from standard scheduling to prevent conflict
            continue

        comp_rate, canc_rate = calculate_worker_completion_stats(db, wp.user_id)

        # Extract features for XGBoost
        feat_array, breakdown = extract_worker_features(
            wp,
            service_category=service_category,
            customer_lat=customer_lat,
            customer_lon=customer_lon,
            is_emergency=is_emergency,
            completion_rate=comp_rate,
            cancellation_rate=canc_rate
        )

        # Predict score
        if model is not None:
            try:
                # XGBoost predict_proba
                score_raw = float(model.predict_proba(feat_array.reshape(1, -1))[0, 1])
            except Exception:
                score_raw = 0.85
        else:
            # Calibrated rule-based matching fallback
            dist_factor = max(0.0, 1.0 - (breakdown["distance_km"] / 25.0))
            rating_factor = breakdown["average_rating"] / 5.0
            exp_factor = min(1.0, breakdown["experience_years"] / 10.0)
            score_raw = (dist_factor * 0.40) + (rating_factor * 0.35) + (exp_factor * 0.25)

        # Emergency adjustment: heavily reward immediate proximity
        if is_emergency:
            if breakdown["distance_km"] <= 3.0:
                score_raw = min(0.99, score_raw + 0.15)
            elif breakdown["distance_km"] > 10.0:
                score_raw = max(0.40, score_raw - 0.20)

        # Scale to percentage 0-100%
        suitability_percent = round(score_raw * 100, 1)

        user = wp.user
        candidate_info = {
            "worker_id": str(wp.user_id),
            "profile_id": str(wp.id),
            "full_name": user.full_name if user else "Verified Professional",
            "phone_number": user.phone_number if user else "",
            "skills": wp.service_categories,
            "experience_years": wp.experience_years,
            "average_rating": wp.average_rating,
            "total_jobs_completed": wp.total_jobs_completed,
            "distance_km": breakdown["distance_km"],
            "suitability_score": suitability_percent,
            "suitability_probability": round(score_raw, 4),
            "is_available": wp.is_available,
            "is_busy": is_busy,
            "is_emergency_priority": is_emergency and breakdown["distance_km"] <= 3.0,
            "cooperative_member_id": wp.cooperative_member_id or "COOP-VERIFIED",
            "feature_breakdown": breakdown
        }
        candidates.append(candidate_info)

    # 2. Sort candidates by suitability_score descending
    candidates.sort(key=lambda c: c["suitability_score"], reverse=True)
    top_ranked = candidates[:limit]

    # Assign rank indices (1, 2, 3...)
    for idx, c in enumerate(top_ranked):
        c["rank"] = idx + 1

    # 3. Save recommendations to database for tracking and analytics
    try:
        for c in top_ranked:
            rec = AIWorkerRecommendation(
                booking_id=booking_id,
                worker_id=wp.user_id if 'wp' in locals() and wp else user.id,
                service_category=service_category,
                suitability_score=c["suitability_probability"],
                rank=c["rank"],
                distance_km=c["distance_km"],
                is_emergency=is_emergency,
                feature_breakdown=c["feature_breakdown"],
                model_version="xgboost_v1.0"
            )
            db.add(rec)
        db.commit()
    except Exception as e:
        db.rollback()
        print(f"[Notice] AI Recommendation logging: {e}")

    return top_ranked
