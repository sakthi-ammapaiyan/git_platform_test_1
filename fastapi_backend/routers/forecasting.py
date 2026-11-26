"""
AI Demand Forecasting & Analytics Router
Exposes demand forecasting, popularity metrics, and workforce recommendations.
"""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from typing import Dict, Any

try:
    from database import get_db
    from models import User, UserRole
    from auth_middleware import get_current_user, require_roles
    from services.forecasting_service import DemandForecastingService
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import User, UserRole
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.forecasting_service import DemandForecastingService

router = APIRouter(prefix="/api/forecasting", tags=["AI Demand Forecasting"])


@router.get("/demand")
def get_demand_forecast(
    days_ahead: int = 7,
    db: Session = Depends(get_db),
    # Public or authenticated access for platform intelligence
):
    """
    Generate AI service demand forecast and popularity breakdown.
    Does not invent fake data; indicates sample size and confidence transparently.
    """
    return DemandForecastingService.get_demand_forecast(db=db, days_ahead=days_ahead)


@router.get("/workforce-recommendations")
def get_workforce_recommendations(
    db: Session = Depends(get_db),
    current_admin: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
):
    """
    Generate workforce deployment recommendations based on demand forecasts vs active capacity.
    """
    forecast = DemandForecastingService.get_demand_forecast(db=db)
    return {
        "status": "success",
        "workforce_recommendations": forecast["workforce_recommendations"],
        "sample_size": forecast["sample_size"],
        "data_confidence": forecast["data_confidence"]
    }

