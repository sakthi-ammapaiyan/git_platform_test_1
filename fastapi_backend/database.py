import os
os.environ.setdefault("DISABLE_SQLALCHEMY_CEXT", "1")
import logging
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker

try:
    from config import settings
except ImportError:
    from fastapi_backend.config import settings

logger = logging.getLogger("uvicorn")

raw_db_url = settings.DATABASE_URL
# SQLAlchemy 2.0+ requires postgresql+psycopg2:// for psycopg2 driver
if raw_db_url.startswith("postgresql://"):
    raw_db_url = raw_db_url.replace("postgresql://", "postgresql+psycopg2://", 1)

def _build_engine(url: str):
    connect_args = {}
    extra_args = {"pool_pre_ping": True}
    if "sqlite" in url:
        connect_args["check_same_thread"] = False
    else:
        extra_args["pool_size"] = 10
        extra_args["max_overflow"] = 20
    return create_engine(url, connect_args=connect_args, **extra_args)

try:
    engine = _build_engine(raw_db_url)
    # Test connection on startup
    with engine.connect() as conn:
        pass
except Exception as e:
    # In development, fall back to SQLite if PostgreSQL is unavailable
    if settings.ENVIRONMENT == "development":
        fallback_sqlite_url = "sqlite:///./sakthi_seva.db"
        logger.warning(
            f"[Database Notice] Could not connect to PostgreSQL at {raw_db_url} ({e}). "
            f"Using local development SQLite fallback: {fallback_sqlite_url}"
        )
        engine = _build_engine(fallback_sqlite_url)
    else:
        raise

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()

