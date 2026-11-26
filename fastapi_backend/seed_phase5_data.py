"""
Sakthi Seva – Phase 5 Seed Data
Seeds sample courses, community notices, worker digital IDs, skill passports,
addresses, badges, and default schedules.
"""
import sys
import os
import uuid
from datetime import datetime, date, timedelta

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import SessionLocal
from models import (
    User, UserRole, WorkerProfile, CustomerProfile,
    CustomerAddress, CustomerFavouriteWorker, RecurringBookingSchedule,
    WorkerLeaveCalendar, WorkerTrainingCourse, WorkerCourseEnrollment,
    CommunityNotice, ServiceDispute, UserReportBlock, WorkerBadge, WorkerLiveLocation
)

def seed_phase5():
    print("[Seed Phase 5] Seeding Phase 5 innovation & cooperative ecosystem records...")
    db = SessionLocal()

    try:
        admin_user = db.query(User).filter(User.role == UserRole.admin).first()
        worker_user = db.query(User).filter(User.role == UserRole.worker).first()
        customer_user = db.query(User).filter(User.role == UserRole.customer).first()

        assert admin_user and worker_user and customer_user, "Core users must exist"

        # 1. Seed Training Courses
        courses = [
            {
                "title": "Industrial & Home Electrical Safety (TN-SAFE-101)",
                "title_ta": "தொழில்துறை மற்றும் வீட்டு மின்சார பாதுகாப்பு வழிகாட்டுதல்",
                "category": "Electrical Safety",
                "description": "Comprehensive practical safety guidelines, zero-voltage verification, MCB/ELCB trip diagnosis, and high-voltage PPE protocols.",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "duration_minutes": 45,
                "is_mandatory_safety": True,
                "skills_awarded": ["Zero-Energy Verification", "ELCB Diagnostics", "OSHA Compliance"],
                "badge_name": "Safety Certified Pro"
            },
            {
                "title": "Modern PEX & PVC Leak Detection Protocols",
                "title_ta": "நவீன குழாய் கசிவு கண்டறிதல் மற்றும் பழுதுபார்க்கும் முறை",
                "category": "Modern Plumbing",
                "description": "Techniques for non-destructive leak acoustic testing, PEX expansion joint crimping, and rooftop solar water heater connections.",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "duration_minutes": 40,
                "is_mandatory_safety": False,
                "skills_awarded": ["Acoustic Leak Detection", "PEX Crimping", "Pressure Testing"],
                "badge_name": "Hydro Specialist"
            },
            {
                "title": "Cooperative Ethics, Grievance Rights & Service Excellence",
                "title_ta": "கூட்டுறவு தார்மீக நெறிகள் மற்றும் நுகர்வோர் சேவை மேன்மை",
                "category": "Customer Relations",
                "description": "Professional customer interactions, cooperative union dividend rights, fair dispute resolution, and digital receipt delivery.",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "duration_minutes": 30,
                "is_mandatory_safety": True,
                "skills_awarded": ["Cooperative Governance", "Dispute Resolution"],
                "badge_name": "Cooperative Ambassador"
            },
            {
                "title": "Inverter AC Diagnostics & Refrigerant Recovery",
                "title_ta": "இன்வெர்ட்டர் ஏசி பழுது கண்டறிதல் மற்றும் வாயு மீட்பு",
                "category": "Appliance Repair",
                "description": "BLDC compressor error code troubleshooting, eco-friendly R32/R410A recovery, and PCB circuit trace soldering.",
                "video_url": "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
                "duration_minutes": 60,
                "is_mandatory_safety": False,
                "skills_awarded": ["Inverter PCB Diagnostics", "R32 Vacuum Recovery"],
                "badge_name": "Master Technician"
            }
        ]

        created_courses = []
        for c in courses:
            existing = db.query(WorkerTrainingCourse).filter(WorkerTrainingCourse.title == c["title"]).first()
            if not existing:
                course = WorkerTrainingCourse(**c)
                db.add(course)
                db.commit()
                db.refresh(course)
                created_courses.append(course)
            else:
                created_courses.append(existing)

        print(f"[Seed Phase 5] {len(created_courses)} training courses verified.")

        # 2. Seed Enrollment for Worker
        first_course = created_courses[0]
        enrollment = db.query(WorkerCourseEnrollment).filter(
            WorkerCourseEnrollment.worker_id == worker_user.id,
            WorkerCourseEnrollment.course_id == first_course.id
        ).first()
        if not enrollment:
            enr = WorkerCourseEnrollment(
                worker_id=worker_user.id,
                course_id=first_course.id,
                status="completed",
                progress_percent=100,
                quiz_score=94.5,
                completed_at=datetime.utcnow() - timedelta(days=2),
                certificate_id="SS-CERT-2026-0042"
            )
            db.add(enr)
            db.commit()
            print("[Seed Phase 5] Worker course completion record created.")

        # 3. Seed Worker Badges
        badges = [
            ("safety_pro", "Safety Certified Pro", "shield-check", "safety"),
            ("top_rated", "5-Star Top Rated", "star", "milestone"),
            ("master_craftsman", "Master Craftsman", "award", "skill"),
            ("cooperative_pioneer", "Cooperative Pioneer", "users", "cooperative")
        ]
        for b_code, b_title, b_icon, b_cat in badges:
            b_exist = db.query(WorkerBadge).filter(
                WorkerBadge.worker_id == worker_user.id,
                WorkerBadge.badge_code == b_code
            ).first()
            if not b_exist:
                db.add(WorkerBadge(
                    worker_id=worker_user.id,
                    badge_code=b_code,
                    badge_title=b_title,
                    badge_icon=b_icon,
                    category=b_cat
                ))
        db.commit()
        print("[Seed Phase 5] Worker badges verified.")

        # 4. Update WorkerProfile with Digital ID & Skill Passport
        wp = worker_user.worker_profile
        if wp:
            if not wp.digital_id_number:
                wp.digital_id_number = f"SS-WKR-2026-{str(worker_user.id)[:4].upper()}"
            if not wp.skill_passport_data:
                wp.skill_passport_data = {
                    "passport_tier": "Gold Certified Specialist",
                    "cooperative_society": "Coimbatore Urban Labour Contract Co-op Society Ltd.",
                    "practical_assessments": [
                        {"skill": "Domestic Conduit Wiring", "score": "A+", "evaluated_by": "ITI Assessor Board", "date": "2026-01-15"},
                        {"skill": "Underground Cable Splicing", "score": "A", "evaluated_by": "TN Skill Council", "date": "2026-02-10"}
                    ],
                    "safety_compliance_score": 98.0,
                    "verified_tools_kit": ["Fluke True-RMS Multimeter", "Insulated 1000V Screwdriver Set", "Earthing Resistance Tester"]
                }
            if not wp.working_hours:
                wp.working_hours = {
                    "monday": {"start": "08:00", "end": "18:00", "is_working": True},
                    "tuesday": {"start": "08:00", "end": "18:00", "is_working": True},
                    "wednesday": {"start": "08:00", "end": "18:00", "is_working": True},
                    "thursday": {"start": "08:00", "end": "18:00", "is_working": True},
                    "friday": {"start": "08:00", "end": "18:00", "is_working": True},
                    "saturday": {"start": "08:00", "end": "14:00", "is_working": True},
                    "sunday": {"start": "00:00", "end": "00:00", "is_working": False}
                }
            db.commit()
            print("[Seed Phase 5] Worker Profile updated with Digital ID, Skill Passport, and Working Hours.")

        # 5. Seed Customer Addresses
        addr_list = [
            {
                "label": "Home",
                "recipient_name": customer_user.full_name,
                "phone_number": customer_user.phone_number,
                "address_line": "Flat 302, Green Meadows Apartment, Gandhipuram",
                "landmark": "Near Crosscut Signal",
                "city": "Coimbatore",
                "district": "Coimbatore",
                "postal_code": "641012",
                "latitude": 11.0168,
                "longitude": 76.9558,
                "is_default": True
            },
            {
                "label": "Office",
                "recipient_name": customer_user.full_name,
                "phone_number": customer_user.phone_number,
                "address_line": "Sakthi Tech Park, 4th Floor, Avinashi Road, Peelamedu",
                "landmark": "Opposite PSG Tech",
                "city": "Coimbatore",
                "district": "Coimbatore",
                "postal_code": "641004",
                "latitude": 11.0289,
                "longitude": 77.0028,
                "is_default": False
            },
            {
                "label": "Parents",
                "recipient_name": "S. Natarajan",
                "phone_number": "9845998877",
                "address_line": "18 Sarojini Street, Ram Nagar",
                "landmark": "Near Maruthamalai Bus Stand",
                "city": "Coimbatore",
                "district": "Coimbatore",
                "postal_code": "641009",
                "latitude": 11.0125,
                "longitude": 76.9632,
                "is_default": False
            }
        ]
        for a in addr_list:
            existing_a = db.query(CustomerAddress).filter(
                CustomerAddress.customer_id == customer_user.id,
                CustomerAddress.label == a["label"]
            ).first()
            if not existing_a:
                db.add(CustomerAddress(customer_id=customer_user.id, **a))
        db.commit()
        print("[Seed Phase 5] Customer multiple addresses verified.")

        # 6. Seed Favourite Worker
        fav = db.query(CustomerFavouriteWorker).filter(
            CustomerFavouriteWorker.customer_id == customer_user.id,
            CustomerFavouriteWorker.worker_id == worker_user.id
        ).first()
        if not fav:
            db.add(CustomerFavouriteWorker(
                customer_id=customer_user.id,
                worker_id=worker_user.id,
                notes="Reliable, punctual electrician for our home."
            ))
            db.commit()
            print("[Seed Phase 5] Favourite worker relationship verified.")

        # 7. Seed Recurring Schedule
        rec_sched = db.query(RecurringBookingSchedule).filter(
            RecurringBookingSchedule.customer_id == customer_user.id
        ).first()
        if not rec_sched:
            db.add(RecurringBookingSchedule(
                customer_id=customer_user.id,
                service_category="Electrician",
                address="Flat 302, Green Meadows Apartment, Gandhipuram",
                frequency="weekly",
                preferred_time_slot="10:00 AM",
                day_of_week="Saturday",
                start_date=date.today(),
                end_date=date.today() + timedelta(days=90),
                is_active=True,
                is_paused=False,
                notes="Weekly preventative electrical checkup and inverter maintenance."
            ))
            db.commit()
            print("[Seed Phase 5] Recurring booking schedule verified.")

        # 8. Seed Worker Leave Calendar
        leave = db.query(WorkerLeaveCalendar).filter(
            WorkerLeaveCalendar.worker_id == worker_user.id
        ).first()
        if not leave:
            db.add(WorkerLeaveCalendar(
                worker_id=worker_user.id,
                leave_date=date.today() + timedelta(days=7),
                leave_type="holiday",
                reason="Pongal Festival Family Gathering"
            ))
            db.commit()
            print("[Seed Phase 5] Worker leave calendar entry verified.")

        # 9. Seed Community Notices
        notices = [
            {
                "title": "Annual Cooperative General Body Meeting 2026",
                "title_ta": "ஆண்டு பொதுக்குழுக் கூட்டம் மற்றும் நலத்திட்ட அறிவிப்புகள் 2026",
                "content": "All registered guild workers are invited to the Annual General Body Meeting on Sunday at Coimbatore Cooperative Auditorium. Agenda: 12% welfare dividend distribution, new health card issuance, and electric scooter subsidy.",
                "content_ta": "அனைத்து பதிவுசெய்த தொழிலாளர்களும் ஞாயிற்றுக்கிழமை நடைபெறும் பொதுக்குழுக் கூட்டத்தில் பங்கேற்க அழைக்கப்படுகிறார்கள்.",
                "category": "meeting",
                "target_role": "all",
                "is_pinned": True
            },
            {
                "title": "Solar Rooftop Technical Certification Camp",
                "title_ta": "சூரிய ஒளி கூரை மின்சார பயிற்சி முகாம்",
                "content": "Government subsidized 3-day practical training for electricians in grid-tied solar inverter installations. Successful trainees will receive Class-A Ministry accreditation.",
                "content_ta": "மின் பணியாளர்களுக்கான 3 நாள் சூரிய ஒளி அமைப்பு பயிற்சி முகாம் நடைபெறுகிறது.",
                "category": "training",
                "target_role": "worker",
                "is_pinned": False
            },
            {
                "title": "Fair Tariff & Transparent Cooperative Pricing Guidelines",
                "title_ta": "நுகர்வோருக்கான வெளிப்படையான கட்டண விபரங்கள்",
                "content": "Sakthi Seva enforces zero surge pricing and transparent cooperative base rates. All fees directly support local certified labour without hidden corporate commissions.",
                "content_ta": "சக்தி சேவா நுகர்வோருக்கு கூடுதல் கட்டணமில்லா வெளிப்படையான சேவைகளை வழங்குகிறது.",
                "category": "general",
                "target_role": "customer",
                "is_pinned": False
            }
        ]
        for n in notices:
            existing_n = db.query(CommunityNotice).filter(CommunityNotice.title == n["title"]).first()
            if not existing_n:
                db.add(CommunityNotice(author_id=admin_user.id, **n))
        db.commit()
        print("[Seed Phase 5] Community notices verified.")

        # 10. Seed Worker Live Location
        loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == worker_user.id).first()
        if not loc:
            db.add(WorkerLiveLocation(
                worker_id=worker_user.id,
                latitude=11.0185,
                longitude=76.9620,
                heading=45.0,
                speed_kmh=18.5,
                is_sharing=True
            ))
            db.commit()
            print("[Seed Phase 5] Worker live location initialized.")

        print("[Seed Phase 5] All Phase 5 sample data seeded successfully!")

    finally:
        db.close()

if __name__ == "__main__":
    seed_phase5()
