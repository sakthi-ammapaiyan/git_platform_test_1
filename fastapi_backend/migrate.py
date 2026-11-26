import sys
import os
os.environ.setdefault("DISABLE_SQLALCHEMY_CEXT", "1")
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

        # 3. Phase 3: Inspect and migrate 'worker_welfare' table
        if "worker_welfare" in inspector.get_table_names():
            welfare_cols = [col["name"] for col in inspector.get_columns("worker_welfare")]
            if "emergency_contact_name" not in welfare_cols:
                conn.execute(text("ALTER TABLE worker_welfare ADD COLUMN emergency_contact_name VARCHAR(120);"))
            if "emergency_contact_phone" not in welfare_cols:
                conn.execute(text("ALTER TABLE worker_welfare ADD COLUMN emergency_contact_phone VARCHAR(20);"))
            if "emergency_contact_relationship" not in welfare_cols:
                conn.execute(text("ALTER TABLE worker_welfare ADD COLUMN emergency_contact_relationship VARCHAR(60);"))
            if "blood_group" not in welfare_cols:
                conn.execute(text("ALTER TABLE worker_welfare ADD COLUMN blood_group VARCHAR(10);"))
            if "safety_kit_issued" not in welfare_cols:
                conn.execute(text("ALTER TABLE worker_welfare ADD COLUMN safety_kit_issued BOOLEAN DEFAULT 0;"))
            if "policy_expiry_date" not in welfare_cols:
                conn.execute(text("ALTER TABLE worker_welfare ADD COLUMN policy_expiry_date DATETIME;"))
            print("[Migration] 'worker_welfare' Phase 3 columns verified.")

        # 4. Phase 3: Inspect and migrate 'payments' table
        if "payments" in inspector.get_table_names():
            payment_cols = [col["name"] for col in inspector.get_columns("payments")]
            if "receipt_number" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN receipt_number VARCHAR(64);"))
            if "invoice_number" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN invoice_number VARCHAR(64);"))
            if "welfare_fund_cut" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN welfare_fund_cut NUMERIC(10, 2) DEFAULT 0;"))
            if "refund_status" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN refund_status VARCHAR(32);"))
            if "refund_amount" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN refund_amount NUMERIC(10, 2) DEFAULT 0;"))
            if "refund_reason" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN refund_reason TEXT;"))
            if "stripe_payment_intent_id" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN stripe_payment_intent_id VARCHAR(120);"))
            if "stripe_client_secret" not in payment_cols:
                conn.execute(text("ALTER TABLE payments ADD COLUMN stripe_client_secret VARCHAR(255);"))
            print("[Migration] 'payments' Phase 3 & Stripe columns verified.")

        # 5. Phase 5: Inspect and migrate 'worker_profiles' table
        if "worker_profiles" in inspector.get_table_names():
            w_cols = [col["name"] for col in inspector.get_columns("worker_profiles")]
            if "profession" not in w_cols:
                conn.execute(text("ALTER TABLE worker_profiles ADD COLUMN profession VARCHAR(64);"))
            if "verified_skills" not in w_cols:
                conn.execute(text("ALTER TABLE worker_profiles ADD COLUMN verified_skills JSON;"))
            if "digital_id_number" not in w_cols:
                conn.execute(text("ALTER TABLE worker_profiles ADD COLUMN digital_id_number VARCHAR(64);"))
            if "skill_passport_data" not in w_cols:
                conn.execute(text("ALTER TABLE worker_profiles ADD COLUMN skill_passport_data JSON;"))
            if "working_hours" not in w_cols:
                conn.execute(text("ALTER TABLE worker_profiles ADD COLUMN working_hours JSON;"))
            print("[Migration] 'worker_profiles' columns verified.")

        # 5b. Inspect and migrate 'services' table
        if "services" in inspector.get_table_names():
            s_cols = [col["name"] for col in inspector.get_columns("services")]
            if "eligible_professions" not in s_cols:
                conn.execute(text("ALTER TABLE services ADD COLUMN eligible_professions JSON;"))
            if "eligible_skills" not in s_cols:
                conn.execute(text("ALTER TABLE services ADD COLUMN eligible_skills JSON;"))
            print("[Migration] 'services' eligible columns verified.")

        # 6. Service Bookings Timestamps & Tracking
        if "service_bookings" in inspector.get_table_names():
            b_cols = [col["name"] for col in inspector.get_columns("service_bookings")]
            if "worker_notified_at" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN worker_notified_at DATETIME;"))
            if "accepted_at" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN accepted_at DATETIME;"))
            if "rejected_at" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN rejected_at DATETIME;"))
            if "rejection_reason" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN rejection_reason TEXT;"))
            if "cancelled_at" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN cancelled_at DATETIME;"))
            if "en_route_at" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN en_route_at DATETIME;"))
            if "arrived_at" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN arrived_at DATETIME;"))
            if "rescheduled_at" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN rescheduled_at DATETIME;"))
            if "worker_latitude" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN worker_latitude FLOAT;"))
            if "worker_longitude" not in b_cols:
                conn.execute(text("ALTER TABLE service_bookings ADD COLUMN worker_longitude FLOAT;"))
            print("[Migration] 'service_bookings' tracking columns verified.")

        # 7. Worker Skills table migration
        if "worker_skills" in inspector.get_table_names():
            ws_cols = [col["name"] for col in inspector.get_columns("worker_skills")]
            if "skill_id" not in ws_cols:
                conn.execute(text("ALTER TABLE worker_skills ADD COLUMN skill_id VARCHAR(36);"))
            if "experience_years" not in ws_cols:
                conn.execute(text("ALTER TABLE worker_skills ADD COLUMN experience_years INTEGER DEFAULT 0;"))
            if "verification_status" not in ws_cols:
                conn.execute(text("ALTER TABLE worker_skills ADD COLUMN verification_status VARCHAR(32) DEFAULT 'pending';"))
            if "certificate_url" not in ws_cols:
                conn.execute(text("ALTER TABLE worker_skills ADD COLUMN certificate_url VARCHAR(512);"))
            if "assessment_record" not in ws_cols:
                conn.execute(text("ALTER TABLE worker_skills ADD COLUMN assessment_record JSON;"))
            if "verification_notes" not in ws_cols:
                conn.execute(text("ALTER TABLE worker_skills ADD COLUMN verification_notes TEXT;"))
            print("[Migration] 'worker_skills' multi-skill columns verified.")

        # 8. Notifications table migration for FCM & rich history
        if "notifications" in inspector.get_table_names():
            notif_cols = [col["name"] for col in inspector.get_columns("notifications")]
            if "message" not in notif_cols:
                conn.execute(text("ALTER TABLE notifications ADD COLUMN message TEXT;"))
            if "related_booking_id" not in notif_cols:
                conn.execute(text("ALTER TABLE notifications ADD COLUMN related_booking_id VARCHAR(36);"))
            if "sent_at" not in notif_cols:
                conn.execute(text("ALTER TABLE notifications ADD COLUMN sent_at DATETIME;"))
            if "delivery_status" not in notif_cols:
                conn.execute(text("ALTER TABLE notifications ADD COLUMN delivery_status VARCHAR(32) DEFAULT 'pending';"))
            print("[Migration] 'notifications' FCM history columns verified.")

        # 9. Verify device_tokens table and indexes
        if "device_tokens" in inspector.get_table_names():
            try:
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_user_device_token ON device_tokens(user_id, device_token);"))
                print("[Migration] Unique index on device_tokens verified.")
            except Exception as e:
                print(f"[Migration Warning] device_tokens index: {e}")

        # 10. Verify stored_files table and indexes
        if "stored_files" in inspector.get_table_names():
            try:
                conn.execute(text("CREATE UNIQUE INDEX IF NOT EXISTS uq_stored_files_path ON stored_files(storage_path);"))
                print("[Migration] Unique index on stored_files verified.")
            except Exception as e:
                print(f"[Migration Warning] stored_files index: {e}")

        # 11. Worker Certificate Verification System table & indexes
        if "worker_certificates" in inspector.get_table_names():
            cert_cols = [col["name"] for col in inspector.get_columns("worker_certificates")]
            if "status" not in cert_cols:
                conn.execute(text("ALTER TABLE worker_certificates ADD COLUMN status VARCHAR(32) DEFAULT 'pending';"))
            if "verification_date" not in cert_cols:
                conn.execute(text("ALTER TABLE worker_certificates ADD COLUMN verification_date DATETIME;"))
            if "rejection_reason" not in cert_cols:
                conn.execute(text("ALTER TABLE worker_certificates ADD COLUMN rejection_reason TEXT;"))
            if "admin_notes" not in cert_cols:
                conn.execute(text("ALTER TABLE worker_certificates ADD COLUMN admin_notes TEXT;"))
            try:
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_worker_certificates_worker_id ON worker_certificates(worker_id);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_worker_certificates_status ON worker_certificates(status);"))
                conn.execute(text("CREATE INDEX IF NOT EXISTS idx_worker_certificates_cert_id ON worker_certificates(certificate_id);"))
                print("[Migration] 'worker_certificates' indexes verified.")
            except Exception as e:
                print(f"[Migration Warning] worker_certificates index: {e}")
            print("[Migration] 'worker_certificates' table verified.")

    print("[Migration] Migration completed successfully!")

if __name__ == "__main__":
    run_migration()
