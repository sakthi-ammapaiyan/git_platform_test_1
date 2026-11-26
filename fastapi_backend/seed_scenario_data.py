"""
Sakthi Seva – Scenario Data Seeder
Guarantees presence of:
1. Services catalog including Driver, Electrician, Plumber, etc.
2. Customer 'Sakthi' (Phone: 9876543210, Password: password123)
3. Worker 'Sarathi' (Driver, Phone: 9876543215, Password: password123)
4. Worker 'Karthik Driver' (Driver, Phone: 9876543216, Password: password123)
5. Worker Availability records
"""
import sys
import os
import uuid
from datetime import datetime

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal
from models import (
    User, CustomerProfile, WorkerProfile, Service, UserRole,
    VerificationStatus, WorkerAvailability, WorkerWelfare
)
from security import hash_password

def seed():
    db = SessionLocal()
    try:
        print("[Scenario Seed] Checking and seeding services...")
        standard_services = [
            {
                "name_en": "Professional Driver Services",
                "name_ta": "தொழில்முறை ஓட்டுநர் சேவைகள்",
                "category": "Driver",
                "description_en": "Experienced personal, commercial, and outstation drivers for cars, vans, and commercial vehicles.",
                "description_ta": "கார், வேன் மற்றும் வணிக வாகனங்களுக்கான அனுபவமிக்க தனிப்பட்ட மற்றும் வெளியூர் ஓட்டுநர்கள்.",
                "icon": "🚗",
                "base_price": 450.0
            },
            {
                "name_en": "Electrical Repair & Wiring",
                "name_ta": "மின்சார பழுதுபார்ப்பு மற்றும் வயரிங்",
                "category": "Electrician",
                "description_en": "Short circuits, switchboard repair, appliance installation, and home wiring.",
                "description_ta": "மின்சுற்று பழுது, சுவிட்ச் போர்டு சரிசெய்தல் மற்றும் வீட்டு வயரிங்.",
                "icon": "⚡",
                "base_price": 299.0
            },
            {
                "name_en": "Plumbing & Pipe Leakage",
                "name_ta": "பிளம்பிங் மற்றும் குழாய் கசிவு பழுது",
                "category": "Plumber",
                "description_en": "Tap repairs, bathroom fitting, pipe leakage fixing, and tank cleaning.",
                "description_ta": "குழாய் பழுது, குளியலறை பொருத்துதல்கள் மற்றும் தண்ணீர் தொட்டி சுத்தம்.",
                "icon": "🔧",
                "base_price": 249.0
            },
            {
                "name_en": "AC Service & Repair",
                "name_ta": "ஏசி பழுது மற்றும் சேவை",
                "category": "AC Technician",
                "description_en": "Filter cleaning, gas refilling, cooling repair, and compressor check.",
                "description_ta": "வடிகட்டி சுத்தம், எரிவாயு நிரப்புதல் மற்றும் கூலிங் பழுது நீக்குதல்.",
                "icon": "❄️",
                "base_price": 499.0
            },
            {
                "name_en": "Home Wall Painting",
                "name_ta": "வீட்டு சுவர் வர்ணம் பூசுதல்",
                "category": "Painter",
                "description_en": "Interior and exterior wall painting, waterproof priming, and touch-ups.",
                "description_ta": "உள் மற்றும் வெளிப்புற சுவர் பெயிண்டிங், நீர்ப்புகா பூச்சு.",
                "icon": "🎨",
                "base_price": 799.0
            },
            {
                "name_en": "Deep House Cleaning",
                "name_ta": "ஆழ்ந்த வீட்டு தூய்மைப்பணி",
                "category": "Cleaner",
                "description_en": "Kitchen degreasing, bathroom sanitization, floor scrubbing, and dusting.",
                "description_ta": "சமையலறை தூய்மை, குளியலறை கிருமி நீக்கம் மற்றும் தரை சுத்தம்.",
                "icon": "🧹",
                "base_price": 549.0
            },
            {
                "name_en": "Carpentry & Furniture Repair",
                "name_ta": "மரவேலை மற்றும் மரச்சாமான்கள் பழுது",
                "category": "Carpenter",
                "description_en": "Door hinges, cabinet repair, wooden table fix, and custom wood fittings.",
                "description_ta": "கதவு கீல்கள், அலமாரி பழுது மற்றும் மரச்சாமான்கள் சரிசெய்தல்.",
                "icon": "🪚",
                "base_price": 349.0
            },
            {
                "name_en": "Home Appliance Repair",
                "name_ta": "வீட்டு உபகரணங்கள் பழுது",
                "category": "Appliance Repair",
                "description_en": "Washing machine, refrigerator, microwave, and mixer grinder repair.",
                "description_ta": "துணி துவைக்கும் இயந்திரம், குளிர்சாதன பெட்டி பழுது பார்த்தல்.",
                "icon": "🔌",
                "base_price": 399.0
            }
        ]

        for s in standard_services:
            existing = db.query(Service).filter(Service.category == s["category"]).first()
            if not existing:
                db.add(Service(**s))
                print(f"  + Added service category: {s['category']}")
        db.commit()

        # ── 1. Customer 'Sakthi' ──────────────────────────────────────────
        sakthi = db.query(User).filter(User.phone_number == "9876543210").first()
        if not sakthi:
            sakthi = User(
                firebase_uid="usr_9876543210",
                phone_number="9876543210",
                password_hash=hash_password("password123"),
                full_name="Sakthi",
                email="sakthi@gmail.com",
                role=UserRole.customer,
                is_active=True,
                is_verified=True,
                preferred_language="en",
                token_version=1
            )
            db.add(sakthi)
            db.flush()
            sakthi_profile = CustomerProfile(
                user_id=sakthi.id,
                address="104 Gandhipuram 4th Street, Coimbatore",
                city="Coimbatore",
                latitude=11.0183,
                longitude=76.9725
            )
            db.add(sakthi_profile)
            db.commit()
            print("  + Seeded Customer: Sakthi (Phone: 9876543210)")
        else:
            # Ensure full name is Sakthi and password is reset
            sakthi.full_name = "Sakthi"
            sakthi.password_hash = hash_password("password123")
            if not sakthi.customer_profile:
                db.add(CustomerProfile(
                    user_id=sakthi.id,
                    address="104 Gandhipuram 4th Street, Coimbatore",
                    city="Coimbatore",
                    latitude=11.0183,
                    longitude=76.9725
                ))
            db.commit()
            print("  ✓ Customer Sakthi verified.")

        # ── 2. Worker 'Sarathi' (Driver) ──────────────────────────────────
        sarathi = db.query(User).filter(User.phone_number == "9876543215").first()
        if not sarathi:
            sarathi = User(
                firebase_uid="usr_9876543215",
                phone_number="9876543215",
                password_hash=hash_password("password123"),
                full_name="Sarathi",
                email="sarathi.driver@coop.tn.gov.in",
                role=UserRole.worker,
                is_active=True,
                is_verified=True,
                preferred_language="en",
                token_version=1
            )
            db.add(sarathi)
            db.flush()
            sarathi_profile = WorkerProfile(
                user_id=sarathi.id,
                service_categories=["Driver"],
                skills_description="Professional LMV/HMV commercial driver with 8 years accident-free experience in city and intercity travel.",
                experience_years=8,
                service_area="Coimbatore & Outstation",
                service_radius_km=25.0,
                is_available=True,
                latitude=11.0168,
                longitude=76.9558,
                average_rating=4.9,
                total_jobs_completed=48,
                total_earnings=28800.0,
                cooperative_member_id="TN-COOP-DRV-0108",
                digital_id_number="SS-WKR-0108",
                verification_status=VerificationStatus.approved
            )
            db.add(sarathi_profile)

            # Welfare & Insurance
            db.add(WorkerWelfare(
                worker_id=sarathi.id,
                insurance_policy_number="TN-COOP-DRV-2026-9901",
                insurance_provider="Tamil Nadu Motor Transport Workers Welfare Board",
                insurance_status="active",
                welfare_fund_balance=6200.0,
                total_hours_worked=380,
                training_certifications=["Defensive Driving & Road Safety Level 3", "First Aid Certified"]
            ))

            # Weekly Availability
            days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
            for d in days:
                db.add(WorkerAvailability(
                    worker_id=sarathi.id,
                    day_of_week=d,
                    start_time="08:00",
                    end_time="20:00",
                    is_available=True,
                    notes="Available for city and highway bookings"
                ))
            db.commit()
            print("  + Seeded Worker: Sarathi - Driver (Phone: 9876543215)")
        else:
            sarathi.full_name = "Sarathi"
            sarathi.password_hash = hash_password("password123")
            if sarathi.worker_profile:
                sarathi.worker_profile.service_categories = ["Driver"]
                sarathi.worker_profile.is_available = True
                sarathi.worker_profile.verification_status = VerificationStatus.approved
            db.commit()
            print("  ✓ Worker Sarathi verified.")

        # ── 3. Worker 'Karthik Driver' (Alternative Driver Worker) ───────────
        karthik_drv = db.query(User).filter(User.phone_number == "9876543216").first()
        if not karthik_drv:
            karthik_drv = User(
                firebase_uid="usr_9876543216",
                phone_number="9876543216",
                password_hash=hash_password("password123"),
                full_name="Karthik Driver",
                email="karthik.driver@coop.tn.gov.in",
                role=UserRole.worker,
                is_active=True,
                is_verified=True,
                preferred_language="en",
                token_version=1
            )
            db.add(karthik_drv)
            db.flush()
            karthik_profile = WorkerProfile(
                user_id=karthik_drv.id,
                service_categories=["Driver"],
                skills_description="Private chauffeur & airport transfer driver with 5 years experience.",
                experience_years=5,
                service_area="Coimbatore South",
                service_radius_km=15.0,
                is_available=True,
                latitude=11.0020,
                longitude=76.9650,
                average_rating=4.7,
                total_jobs_completed=18,
                total_earnings=10800.0,
                cooperative_member_id="TN-COOP-DRV-0214",
                digital_id_number="SS-WKR-0214",
                verification_status=VerificationStatus.approved
            )
            db.add(karthik_profile)
            db.commit()
            print("  + Seeded Worker: Karthik Driver (Phone: 9876543216)")
        else:
            karthik_drv.full_name = "Karthik Driver"
            karthik_drv.password_hash = hash_password("password123")
            db.commit()
            print("  ✓ Worker Karthik Driver verified.")

        print("[Scenario Seed] Completed successfully!")
    finally:
        db.close()

if __name__ == "__main__":
    seed()
