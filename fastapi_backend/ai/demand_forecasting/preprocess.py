"""
Preprocess time series and categorical features for XGBoost Demand Forecasting.
Extracts calendar features, lag values, rolling means, and spatial encodings.
"""
from datetime import datetime, timedelta
from typing import List, Dict, Any, Tuple
import numpy as np

CATEGORIES = [
    "Electrician",
    "Plumber",
    "Painter",
    "Cleaner",
    "AC Technician",
    "Carpenter",
    "Appliance Repair",
    "Gardener"
]

LOCATIONS = [
    "RS Puram",
    "Gandhipuram",
    "Peelamedu",
    "Saravanampatti",
    "Saibaba Colony",
    "Singanallur",
    "Kuniyamuthur",
    "Coimbatore Central"
]

FORECAST_FEATURES = [
    "category_idx",
    "location_idx",
    "day_of_week",
    "is_weekend",
    "month",
    "day_of_month",
    "lag_7_days",
    "rolling_mean_7d",
    "is_month_start_or_end"
]


def encode_features_for_demand(
    category: str,
    location: str,
    target_date: datetime,
    lag_7_days: float = 3.0,
    rolling_mean_7d: float = 4.0
) -> np.ndarray:
    """Extract numerical feature vector for demand regression."""
    cat_idx = CATEGORIES.index(category) if category in CATEGORIES else 0
    loc_idx = LOCATIONS.index(location) if location in LOCATIONS else 0
    dow = target_date.weekday()
    is_weekend = 1.0 if dow in [5, 6] else 0.0
    month = target_date.month
    dom = target_date.day
    is_month_boundary = 1.0 if dom in [1, 2, 28, 29, 30, 31] else 0.0

    features = [
        float(cat_idx),
        float(loc_idx),
        float(dow),
        is_weekend,
        float(month),
        float(dom),
        float(lag_7_days),
        float(rolling_mean_7d),
        is_month_boundary
    ]
    return np.array(features, dtype=np.float32)
