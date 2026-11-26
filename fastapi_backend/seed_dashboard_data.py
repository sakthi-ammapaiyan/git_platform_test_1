"""
Seed initial cooperative services, worker welfare record, GPS locations, and sample bookings.
"""
import uuid
import datetime
import json
from sqlalchemy.orm import Session
from database import SessionLocal, engine
from models import (
    User, WorkerProfile, CustomerProfile, Service, WorkerWelfare,
    ServiceBooking, BookingStatus, BookingType, UserRole, VerificationStatus
)
from security import hash_password

def seed_data():
    db: Session = SessionLocal()
    try:
        # 1. Seed Services
        existing_services = db.query(Service).count()
        if existing_services == 0:
            services_data = [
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
            for s in services_data:
                db.add(Service(**s))
            db.commit()
            print("[Seed] 7 standard cooperative services inserted.")

        # 2. Update Robert Miller's Worker Profile with GPS coordinates & details
        worker_user = db.query(User).filter(User.phone_number == "9876543211").first()
        if worker_user and worker_user.worker_profile:
            wp = worker_user.worker_profile
            wp.latitude = 11.0168  # Coimbatore Central
            wp.longitude = 76.9558
            wp.is_available = True
            wp.service_radius_km = 15.0
            wp.average_rating = 4.8
            wp.total_jobs_completed = 14
            wp.total_earnings = 8400.0
            wp.cooperative_member_id = "TN-COOP-2026-0814"
            wp.verification_status = VerificationStatus.approved
            db.commit()
            print("[Seed] Updated Robert Miller coordinates and cooperative credentials.")

            # 3. Seed Worker Welfare for Robert Miller
            existing_welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == worker_user.id).first()
            if not existing_welfare:
                welfare = WorkerWelfare(
                    worker_id=worker_user.id,
                    insurance_policy_number="TN-COOP-GIG-2026-8842",
                    insurance_provider="Tamil Nadu Gig Workers Welfare Board & United India Insurance",
                    insurance_status="active",
                    welfare_fund_balance=3450.0,
                    total_hours_worked=168,
                    training_certifications=[
                        "NSDC Certified Household Plumber Grade 1",
                        "Cooperative Safety & Electrical Standards Level 2"
                    ]
                )
                db.add(welfare)
                db.commit()
                print("[Seed] Created Worker Welfare & Insurance record for Robert Miller.")

        # 4. Seed an additional Electrician Worker: David Smith
        david = db.query(User).filter(User.phone_number == "9876543212").first()
        if not david:
            david = User(
                firebase_uid="usr_9876543212",
                phone_number="9876543212",
                password_hash=hash_password("123456"),
                full_name="David Smith",
                email="david.electrician@coop.tn.gov.in",
                role=UserRole.worker,
                is_active=True,
                is_verified=True,
                preferred_language="en",
                token_version=1
            )
            db.add(david)
            db.flush()

            david_profile = WorkerProfile(
                user_id=david.id,
                service_categories=["Electrician", "Appliance Repair"],
                skills_description="Licensed Industrial & Domestic Wireman with 6+ years experience.",
                experience_years=6,
                service_area="Coimbatore North & RS Puram",
                service_radius_km=12.0,
                is_available=True,
                latitude=11.0250,
                longitude=76.9600,
                average_rating=4.9,
                total_jobs_completed=22,
                total_earnings=13200.0,
                cooperative_member_id="TN-COOP-2026-0422",
                verification_status=VerificationStatus.approved
            )
            db.add(david_profile)

            david_welfare = WorkerWelfare(
                worker_id=david.id,
                insurance_policy_number="TN-COOP-GIG-2026-4412",
                insurance_provider="Tamil Nadu Gig Workers Welfare Board & United India Insurance",
                insurance_status="active",
                welfare_fund_balance=5120.0,
                total_hours_worked=280,
                training_certifications=["TANGEDCO Electrical Safety Certificate"]
            )
            db.add(david_welfare)
            db.commit()
            print("[Seed] Created worker David Smith (Electrician).")

        # 5. Seed Initial Historical Bookings for AI Demand Forecasting
        customer = db.query(User).filter(User.phone_number == "9876543210").first()
        if customer and db.query(ServiceBooking).count() == 0:
            now = datetime.datetime.utcnow()
            sample_bookings = [
                {
                    "customer_id": customer.id,
                    "worker_id": worker_user.id if worker_user else None,
                    "service_category": "Plumber",
                    "description": "Fix major pipeline leakage under kitchen sink",
                    "status": BookingStatus.completed,
                    "booking_type": BookingType.scheduled,
                    "booking_time": now - datetime.timedelta(days=4, hours=3),
                    "address": "14 Gandhi Nagar, RS Puram, Coimbatore",
                    "total_amount": 350.0,
                    "final_price": 350.0,
                    "created_at": now - datetime.timedelta(days=4, hours=3),
                    "completed_at": now - datetime.timedelta(days=4, hours=1),
                    "is_emergency": False
                },
                {
                    "customer_id": customer.id,
                    "worker_id": david.id if david else None,
                    "service_category": "Electrician",
                    "description": "Main circuit breaker tripped, emergency power restore",
                    "status": BookingStatus.completed,
                    "booking_type": BookingType.emergency,
                    "booking_time": now - datetime.timedelta(days=3, hours=5),
                    "address": "42 Race Course Road, Coimbatore",
                    "total_amount": 800.0,
                    "final_price": 800.0,
                    "created_at": now - datetime.timedelta(days=3, hours=5),
                    "completed_at": now - datetime.timedelta(days=3, hours=4),
                    "is_emergency": True
                },
                {
                    "customer_id": customer.id,
                    "worker_id": david.id if david else None,
                    "service_category": "Electrician",
                    "description": "Ceiling fan installation and switch replacement",
                    "status": BookingStatus.completed,
                    "booking_type": BookingType.scheduled,
                    "booking_time": now - datetime.timedelta(days=2, hours=2),
                    "address": "14 Gandhi Nagar, RS Puram, Coimbatore",
                    "total_amount": 400.0,
                    "final_price": 400.0,
                    "created_at": now - datetime.timedelta(days=2, hours=2),
                    "completed_at": now - datetime.timedelta(days=2),
                    "is_emergency": False
                },
                {
                    "customer_id": customer.id,
                    "worker_id": worker_user.id if worker_user else None,
                    "service_category": "Plumber",
                    "description": "Bathroom shower mixer valve repair",
                    "status": BookingStatus.accepted,
                    "booking_type": BookingType.immediate,
                    "booking_time": now - datetime.timedelta(hours=2),
                    "address": "88 Cross Cut Road, Gandhipuram, Coimbatore",
                    "total_amount": 300.0,
                    "created_at": now - datetime.timedelta(hours=2),
                    "is_emergency": False
                },
                {
                    "customer_id": customer.id,
                    "worker_id": None,
                    "service_category": "AC Technician",
                    "description": "AC blowing hot air, urgent gas leak check",
                    "status": BookingStatus.requested,
                    "booking_type": BookingType.emergency,
                    "booking_time": now - datetime.timedelta(minutes=30),
                    "address": "22 Avinashi Road, Peelamedu, Coimbatore",
                    "total_amount": 800.0,
                    "created_at": now - datetime.timedelta(minutes=30),
                    "is_emergency": True
                }
            ]

            for b in sample_bookings:
                db.add(ServiceBooking(**b))
            db.commit()
            print("[Seed] Inserted 5 sample bookings for testing & AI demand baseline.")

        print("[Seed] All initial data successfully synchronized!")
    finally:
        db.close()

if __name__ == "__main__":
    seed_data()
