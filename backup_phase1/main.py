from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
try:
    from config import settings
    from database import engine, Base
    import models
    from routers import auth, admin, bookings, services, reviews, notifications, workers, customers, helpline, payments
except ImportError:
    from fastapi_backend.config import settings
    from fastapi_backend.database import engine, Base
    from fastapi_backend import models
    from fastapi_backend.routers import auth, admin, bookings, services, reviews, notifications, workers, customers, helpline, payments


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
    version="2.0.0",
    lifespan=lifespan,
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Register All Routers ──────────────────────────────────────────────
app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(bookings.router)
app.include_router(services.router)
app.include_router(reviews.router)
app.include_router(notifications.router)
app.include_router(workers.router)
app.include_router(customers.router)
app.include_router(helpline.router)
app.include_router(payments.router)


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
