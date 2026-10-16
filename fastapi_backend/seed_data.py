import sys
import os

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import engine, SessionLocal, Base
from models import User, CustomerProfile, WorkerProfile, UserRole, VerificationStatus
from security import hash_password

def seed_defaults():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # 1. Customer Demo: 9876543210 (pw: 123456)
        c_user = db.query(User).filter(User.phone_number == "9876543210").first()
        if not c_user:
            c_user = User(
                firebase_uid="demo_customer_1",
                phone_number="9876543210",
                password_hash=hash_password("123456"),
                full_name="Sakthi Customer",
                email="customer@sakthiseva.app",
                role=UserRole.customer,
                is_active=True,
                is_verified=True,
                token_version=1
            )
            db.add(c_user)
            db.flush()
            db.add(CustomerProfile(user_id=c_user.id, address="123 Gandhipuram", city="Coimbatore"))
            print("[Seed] Created Customer Demo Account: 9876543210")

        # 2. Worker Demo: 9876543211 (pw: 123456)
        w_user = db.query(User).filter(User.phone_number == "9876543211").first()
        if not w_user:
            w_user = User(
                firebase_uid="demo_worker_1",
                phone_number="9876543211",
                password_hash=hash_password("123456"),
                full_name="Robert Miller",
                email="robert@sakthiseva.app",
                role=UserRole.worker,
                is_active=True,
                is_verified=True,
                token_version=1
            )
            db.add(w_user)
            db.flush()
            db.add(WorkerProfile(
                user_id=w_user.id,
                service_categories=["Plumber", "Technician"],
                skills_description="Expert residential and commercial plumbing and pipe installation.",
                experience_years=5,
                service_area="Coimbatore Central",
                verification_status=VerificationStatus.approved
            ))
            print("[Seed] Created Worker Demo Account: 9876543211")

        # 3. Admin Demo: 9999999999 (pw: admin123)
        a_user = db.query(User).filter(User.phone_number == "9999999999").first()
        if not a_user:
            a_user = User(
                firebase_uid="demo_admin_1",
                phone_number="9999999999",
                password_hash=hash_password("admin123"),
                full_name="System Administrator",
                email="admin@sakthiseva.app",
                role=UserRole.admin,
                is_active=True,
                is_verified=True,
                token_version=1
            )
            db.add(a_user)
            print("[Seed] Created Admin Demo Account: 9999999999")

        # 4. Helpline Demo: 9876543299 (pw: help123)
        h_user = db.query(User).filter(User.phone_number == "9876543299").first()
        if not h_user:
            h_user = User(
                firebase_uid="demo_helpline_1",
                phone_number="9876543299",
                password_hash=hash_password("help123"),
                full_name="Sakthi Helpline Officer",
                email="helpline@sakthiseva.app",
                role=UserRole.helpline,
                is_active=True,
                is_verified=True,
                token_version=1
            )
            db.add(h_user)
            print("[Seed] Created Helpline Demo Account: 9876543299")

        db.commit()
        print("[Seed] Default accounts successfully seeded.")
    except Exception as e:
        db.rollback()
        print(f"[Seed Error] {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_defaults()
