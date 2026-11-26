"""
Worker Matching Preprocessing & Feature Engineering
Computes geospatial distance, aggregates worker performance metrics,
and prepares feature vectors for XGBoost worker suitability models.
"""
import math
from typing import Dict, Any, List, Optional, Tuple
import numpy as np


def haversine_distance(lat1: Optional[float], lon1: Optional[float],
                       lat2: Optional[float], lon2: Optional[float]) -> float:
    """
    Compute great circle distance between two GPS coordinates in kilometers.
    Defaults to 5.0 km if coordinates are missing.
    """
    if lat1 is None or lon1 is None or lat2 is None or lon2 is None:
        return 5.0  # Safe default distance within typical city cluster

    R = 6371.0  # Earth radius in kilometers
    dlat = math.radians(lat2 - lat1)
    dlon = math.radians(lon2 - lon1)
    a = (math.sin(dlat / 2.0) ** 2 +
         math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) *
         math.sin(dlon / 2.0) ** 2)
    c = 2.0 * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))
    return round(R * c, 2)


FEATURE_NAMES = [
    "experience_years",
    "distance_km",
    "average_rating",
    "is_available",
    "completion_rate",
    "cancellation_rate",
    "total_jobs_completed",
    "category_match",
    "is_emergency",
    "service_radius_match"
]


def extract_worker_features(worker_profile: Any,
                            service_category: str,
                            customer_lat: Optional[float],
                            customer_lon: Optional[float],
                            is_emergency: bool = False,
                            completion_rate: float = 0.95,
                            cancellation_rate: float = 0.05) -> Tuple[np.ndarray, Dict[str, Any]]:
    """
    Extract a normalized 10-dimensional feature array for XGBoost inference.
    """
    experience = float(getattr(worker_profile, "experience_years", 0) or 0)
    worker_lat = getattr(worker_profile, "latitude", None)
    worker_lon = getattr(worker_profile, "longitude", None)
    distance = haversine_distance(customer_lat, customer_lon, worker_lat, worker_lon)
    rating = float(getattr(worker_profile, "average_rating", 4.5) or 4.5)
    is_avail = 1.0 if getattr(worker_profile, "is_available", True) else 0.0

    total_jobs = float(getattr(worker_profile, "total_jobs_completed", 0) or 0)

    # Check category match
    categories = getattr(worker_profile, "service_categories", []) or []
    if isinstance(categories, str):
        categories = [c.strip() for c in categories.split(",")]
    cat_match = 1.0 if any(service_category.lower() in c.lower() for c in categories) else 0.0

    radius = float(getattr(worker_profile, "service_radius_km", 10.0) or 10.0)
    radius_match = 1.0 if distance <= radius else 0.0
    emergency_flag = 1.0 if is_emergency else 0.0

    features = [
        experience,
        distance,
        rating,
        is_avail,
        completion_rate,
        cancellation_rate,
        total_jobs,
        cat_match,
        emergency_flag,
        radius_match
    ]

    breakdown = {
        "experience_years": experience,
        "distance_km": distance,
        "average_rating": rating,
        "is_available": bool(is_avail),
        "completion_rate": completion_rate,
        "cancellation_rate": cancellation_rate,
        "total_jobs_completed": int(total_jobs),
        "category_match": bool(cat_match),
        "is_emergency": is_emergency,
        "service_radius_match": bool(radius_match),
        "service_radius_km": radius
    }

    return np.array(features, dtype=np.float32), breakdown
