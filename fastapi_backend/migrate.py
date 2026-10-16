import sys
import os
from sqlalchemy import inspect, text

# Add current folder to sys.path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import engine, Base, SessionLocal
import models

def run_migration():
    print("[Migration] Starting Sakthi Seva schema migration...")
    
    # 1. Ensure all new tables are created (otp_verifications, revoked_tokens, etc.)
    Base.metadata.create_all(bind=engine)
    print("[Migration] Base.metadata.create_all completed.")

    # 2. Inspect existing 'users' table columns
    inspector = inspect(engine)
    columns = [col["name"] for col in inspector.get_columns("users")]
    print(f"[Migration] Current 'users' columns: {columns}")

    with engine.begin() as conn:
        if "password_hash" not in columns:
            print("[Migration] Adding 'password_hash' column to users table...")
            conn.execute(text("ALTER TABLE users ADD COLUMN password_hash VARCHAR(255);"))
        
        if "is_verified" not in columns:
            print("[Migration] Adding 'is_verified' column to users table...")
            conn.execute(text("ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT 0;"))
            
        if "token_version" not in columns:
            print("[Migration] Adding 'token_version' column to users table...")
            conn.execute(text("ALTER TABLE users ADD COLUMN token_version INTEGER DEFAULT 1;"))

        # Create unique index on phone_number if not already present
        try:
            conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_users_phone ON users(phone_number);"))
            print("[Migration] Unique index on phone_number verified.")
        except Exception as e:
            print(f"[Migration Warning] Index creation: {e}")

    print("[Migration] Migration completed successfully!")

if __name__ == "__main__":
    run_migration()
