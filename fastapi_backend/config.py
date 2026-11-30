import os
from dotenv import load_dotenv

# Load environment variables from .env file immediately
env_path = os.path.join(os.path.dirname(__file__), ".env")
if os.path.exists(env_path):
    load_dotenv(env_path)
else:
    load_dotenv()

from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Sakthi Seva API"
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg2://postgres:postgres@localhost:5432/sakthi_seva_db"
    )
    FIREBASE_CREDENTIALS_PATH: str = os.getenv("FIREBASE_CREDENTIALS_PATH", "serviceAccountKey.json")
    STRIPE_PUBLISHABLE_KEY: str = os.getenv("STRIPE_PUBLISHABLE_KEY", "pk_test_51SakthiSevaDemoKey2026StripePublic")
    STRIPE_SECRET_KEY: str = os.getenv("STRIPE_SECRET_KEY", "sk_test_51SakthiSevaDemoKey2026StripeSecret")
    STRIPE_WEBHOOK_SECRET: str = os.getenv("STRIPE_WEBHOOK_SECRET", "whsec_sakthi_seva_stripe_webhook_2026")
    STRIPE_CURRENCY: str = os.getenv("STRIPE_CURRENCY", "inr")
    CORS_ORIGINS: list[str] = [
        "https://git-platform-test-1.vercel.app",
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:8000",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:8000",
        "https://sakthiseva.in",
        "https://www.sakthiseva.in",
    ]

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
