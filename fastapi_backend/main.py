import os
os.environ.setdefault("DISABLE_SQLALCHEMY_CEXT", "1")
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
try:
    from config import settings
    from database import engine, Base
    import models
    from routers import (
        auth, admin, bookings, services, reviews, notifications, workers,
        customers, helpline, payments, forecasting, ai, welfare, cooperatives,
        reports, trust_safety, community, tracking, storage, certificates
    )
except ImportError:
    from fastapi_backend.config import settings
    from fastapi_backend.database import engine, Base
    from fastapi_backend import models
    from fastapi_backend.routers import (
        auth, admin, bookings, services, reviews, notifications, workers,
        customers, helpline, payments, forecasting, ai, welfare, cooperatives,
        reports, trust_safety, community, tracking, storage, certificates
    )


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create database tables on startup."""
    try:
        Base.metadata.create_all(bind=engine)
        print("[Database] All tables created/verified successfully.")
    except Exception as e:
        print(f"[Database Warning] Table creation deferred or failed: {e}")
    yield


app = FastAPI(
    title="Sakthi Seva – Cooperative Gig Services API",
    description=(
        "Cooperative-owned digital service marketplace API for Labour Cooperative Federations. "
        "Manages authentication, customer/worker profiles, bookings, payments, reviews, "
        "AI-based worker matching, and cooperative administration."
    ),
    version="3.0.0",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_origin_regex=r"^https://.*\.vercel\.app$",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Security & Rate Limiting Middleware (Phase 3) ──────────────────────
import time
from fastapi import Request
from fastapi.responses import JSONResponse

_rate_limit_store = {}

@app.middleware("http")
async def security_and_rate_limiting_middleware(request: Request, call_next):
    # 1. Rate Limiting Check
    client_ip = request.client.host if request.client else "127.0.0.1"
    now = time.time()
    path = request.url.path

    # Keep timestamps within 60s window
    history = [t for t in _rate_limit_store.get(client_ip, []) if now - t < 60]
    
    # 30 req/min for auth, 200 req/min general
    max_requests = 30 if "/api/auth/" in path else 200
    if len(history) >= max_requests:
        return JSONResponse(
            status_code=429,
            content={"detail": "Rate limit exceeded. Please wait a moment before trying again."}
        )

    history.append(now)
    _rate_limit_store[client_ip] = history

    # 2. Process Request
    response = await call_next(request)

    # 3. Add Defensive Security Headers
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["X-XSS-Protection"] = "1; mode=block"
    response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response

# ── Register All Routers ──────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(bookings.router)
app.include_router(bookings.customer_router)
app.include_router(bookings.worker_router)
app.include_router(services.router)
app.include_router(reviews.router)
app.include_router(notifications.router)
app.include_router(workers.router)
app.include_router(customers.router)
app.include_router(helpline.router)
app.include_router(payments.router)
app.include_router(forecasting.router)
app.include_router(ai.router)
app.include_router(welfare.router)
app.include_router(cooperatives.router)
app.include_router(reports.router)
app.include_router(trust_safety.router)
app.include_router(community.router)
app.include_router(tracking.router)
app.include_router(storage.router)
app.include_router(certificates.router)


@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": "Sakthi Seva – Cooperative Gig Services Platform",
        "version": "2.0.0",
        "environment": settings.ENVIRONMENT,
    }


@app.get("/", tags=["Health"])
def root():
    return {
        "message": "Sakthi Seva API is running.",
        "docs": "/docs",
        "health": "/health",
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
