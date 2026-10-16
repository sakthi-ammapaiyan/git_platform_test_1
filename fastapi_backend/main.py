from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
try:
    from config import settings
    from database import engine, Base
    import models
    from routers import auth, admin
except ImportError:
    from fastapi_backend.config import settings
    from fastapi_backend.database import engine, Base
    from fastapi_backend import models
    from fastapi_backend.routers import auth, admin

# Create tables if not already created
try:
    Base.metadata.create_all(bind=engine)
except Exception as e:
    print(f"[Database Warning] Table creation deferred or failed: {e}")

app = FastAPI(
    title="Sakthi Seva – Cooperative Gig Services API",
    description="High-performance backend managing authentication, customer profiles, worker verification, and RBAC.",
    version="1.0.0",
)

# CORS Middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Register Routers
app.include_router(auth.router)
app.include_router(admin.router)

@app.get("/health", tags=["Health"])
def health_check():
    return {
        "status": "healthy",
        "service": "Sakthi Seva Backend",
        "environment": settings.ENVIRONMENT,
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
