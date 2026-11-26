import sys
import os
import uuid

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from database import engine, SessionLocal, Base
from models import (
    User, CustomerProfile, WorkerProfile, Service, WorkerSkill,
    Skill, ServiceSkillMapping, UserRole, VerificationStatus
)
from sqlalchemy import func
from datetime import datetime
from security import hash_password

def seed_defaults():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # 1. Customer Demo: 9876543210 (pw: 123456 or password123)
        c_user = db.query(User).filter(User.phone_number == "9876543210").first()
        if not c_user:
            c_user = User(
                firebase_uid="demo_customer_1",
                phone_number="9876543210",
                password_hash=hash_password("password123"),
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

        # 2. Worker Demo: 9876543211 (Robert Miller - Plumber)
        w_user = db.query(User).filter(User.phone_number == "9876543211").first()
        if not w_user:
            w_user = User(
                firebase_uid="demo_worker_1",
                phone_number="9876543211",
                password_hash=hash_password("password123"),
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
                profession="Plumber",
                service_categories=["Plumbing", "Plumber"],
                skills_description="Expert residential and commercial plumbing, pipe leak fixing, and bathroom installations.",
                verified_skills=["Plumbing", "Pipe leak", "Tap fixing", "Drainage"],
                experience_years=5,
                service_area="Coimbatore Central",
                digital_id_number="SS-WKR-0101",
                profile_photo_url="/images/workers/robert_plumber.jpg",
                average_rating=4.9,
                total_jobs_completed=48,
                verification_status=VerificationStatus.approved
            ))
            print("[Seed] Created Worker Demo Account: 9876543211 (Plumber)")
        else:
            # Update profession and categories for accuracy
            wp = db.query(WorkerProfile).filter(WorkerProfile.user_id == w_user.id).first()
            if wp:
                wp.profession = "Plumber"
                wp.service_categories = ["Plumbing", "Plumber"]
                wp.verified_skills = ["Plumbing", "Pipe leak", "Tap fixing", "Drainage"]
                wp.digital_id_number = wp.digital_id_number or "SS-WKR-0101"
                wp.profile_photo_url = wp.profile_photo_url or "/images/workers/robert_plumber.jpg"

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

        # ─────────────────────────────────────────────────────────────
        # 5. Seed Services (All 9 Required Categories with Eligible Professions)
        # ─────────────────────────────────────────────────────────────
        services_data = [
            {
                "id": uuid.UUID("18ad4b0b-e030-45ab-a662-1622ef90c07e"),
                "name_en": "Painting",
                "name_ta": "வர்ணம் பூசுதல் (Painting)",
                "category": "Painting",
                "description_en": "Interior and exterior wall painting, waterproofing, surface finishing and weather coat protection.",
                "icon": "🎨",
                "base_price": 400.0,
                "eligible_professions": ["Painter"],
                "eligible_skills": ["Painting", "Painter", "Wall painting", "Waterproofing", "Exterior painting", "Interior painting"]
            },
            {
                "id": uuid.UUID("ac04c413-9531-4383-adb8-1162c3679624"),
                "name_en": "Electrical work",
                "name_ta": "மின்சார வேலை (Electrical work)",
                "category": "Electrical work",
                "description_en": "Wiring, switchboard installation, electrical short-circuit fix, fuse and appliance setup.",
                "icon": "⚡",
                "base_price": 300.0,
                "eligible_professions": ["Electrician"],
                "eligible_skills": ["Electrical", "Electrician", "Wiring", "Switchboard", "Circuit repair", "Installation"]
            },
            {
                "id": uuid.UUID("91c99746-0b06-41f1-b6ae-93910e3c7a6e"),
                "name_en": "Plumbing",
                "name_ta": "குழாய் பழுதுபார்ப்பு (Plumbing)",
                "category": "Plumbing",
                "description_en": "Pipe leak repair, tap and valve installation, drainage unclogging, bathroom sanitary fittings.",
                "icon": "🔧",
                "base_price": 250.0,
                "eligible_professions": ["Plumber"],
                "eligible_skills": ["Plumbing", "Plumber", "Pipe leak", "Tap fixing", "Drainage", "Sanitary"]
            },
            {
                "id": uuid.UUID("91866297-08eb-4405-9417-eaf8d38ee55a"),
                "name_en": "Carpentry",
                "name_ta": "மரவேலை (Carpentry)",
                "category": "Carpentry",
                "description_en": "Custom furniture repair, door and lock fitting, wooden shelving, and cabinet adjustments.",
                "icon": "🪚",
                "base_price": 350.0,
                "eligible_professions": ["Carpenter"],
                "eligible_skills": ["Carpentry", "Carpenter", "Woodwork", "Furniture", "Shelving", "Door fitting"]
            },
            {
                "id": uuid.UUID("9c0d5267-3ea4-4015-96dc-787b55adfae1"),
                "name_en": "Driving",
                "name_ta": "ஓட்டுநர் சேவை (Driving)",
                "category": "Driving",
                "description_en": "Professional verified chauffeurs for city travel, outstation trips, airport drops and personal transit.",
                "icon": "🚗",
                "base_price": 500.0,
                "eligible_professions": ["Driver"],
                "eligible_skills": ["Driving", "Driver", "City driving", "Highway driving", "Chauffeur"]
            },
            {
                "id": uuid.UUID("a20b2b5f-54af-4170-80dd-58925606588e"),
                "name_en": "Cleaning",
                "name_ta": "தூய்மை பணி (Cleaning)",
                "category": "Cleaning",
                "description_en": "Deep home sanitization, kitchen and bathroom scrubbing, window and floor disinfection.",
                "icon": "🧹",
                "base_price": 200.0,
                "eligible_professions": ["Cleaner"],
                "eligible_skills": ["Cleaning", "Cleaner", "Deep cleaning", "Floor scrubbing", "Sanitization", "Housekeeping"]
            },
            {
                "id": uuid.UUID("b31c4b70-19fc-4512-a823-7ad91b5b8d21"),
                "name_en": "Gardening",
                "name_ta": "தோட்டக்கலை (Gardening)",
                "category": "Gardening",
                "description_en": "Lawn mowing, hedge and plant pruning, organic fertilization, weeding, and garden landscape care.",
                "icon": "🪴",
                "base_price": 280.0,
                "eligible_professions": ["Gardener"],
                "eligible_skills": ["Gardening", "Gardener", "Lawn care", "Plant pruning", "Soil care", "Landscaping"]
            },
            {
                "id": uuid.UUID("c42d5c81-2a0d-4623-b934-8be02c6c9e32"),
                "name_en": "Home care",
                "name_ta": "முதியோர் & வீட்டு பராமரிப்பு (Home care)",
                "category": "Home care",
                "description_en": "Compassionate elderly assistance, certified patient care, daily medical monitoring and supportive living.",
                "icon": "👵",
                "base_price": 380.0,
                "eligible_professions": ["Caregiver"],
                "eligible_skills": ["Caregiver", "Nursing", "Elderly care", "Home care", "Patient care", "Daily assistance"]
            },
            {
                "id": uuid.UUID("d53e6d92-3b1e-4734-ca45-9cf13d7da143"),
                "name_en": "Technical repair",
                "name_ta": "தொழில்நுட்ப பழுதுபார்ப்பு (Technical repair)",
                "category": "Technical repair",
                "description_en": "Certified appliance repair, air conditioner service, refrigerator, washing machine and home gadget maintenance.",
                "icon": "💻",
                "base_price": 450.0,
                "eligible_professions": ["Technician", "AC Technician"],
                "eligible_skills": ["Technician", "Appliance repair", "AC service", "Electronics", "Laptop repair", "Technical repair"]
            }
        ]

        for s_data in services_data:
            existing_s = db.query(Service).filter(Service.id == s_data["id"]).first()
            if not existing_s:
                # Also check by name/category
                existing_s = db.query(Service).filter(Service.name_en == s_data["name_en"]).first()

            if existing_s:
                existing_s.name_en = s_data["name_en"]
                existing_s.category = s_data["category"]
                existing_s.eligible_professions = s_data["eligible_professions"]
                existing_s.eligible_skills = s_data["eligible_skills"]
                existing_s.base_price = s_data["base_price"]
                existing_s.icon = s_data["icon"]
            else:
                db.add(Service(**s_data))
                print(f"[Seed] Added Service: {s_data['name_en']} -> {s_data['eligible_professions']}")

        # ─────────────────────────────────────────────────────────────
        # 5b. Seed Canonical Skills Catalog & Service-Skill Mapping
        # ─────────────────────────────────────────────────────────────
        canonical_skills = [
            {"name": "Plumber", "desc": "Plumbing, pipe leak, tap fixing, drainage, and sanitary installation"},
            {"name": "Electrician", "desc": "Domestic and commercial wiring, switchboard, fuse, and circuit repair"},
            {"name": "Painter", "desc": "Interior and exterior wall painting, waterproofing, and surface finishing"},
            {"name": "Carpenter", "desc": "Custom woodwork, furniture repair, door fitting, and shelving"},
            {"name": "Driver", "desc": "City driving, outstation trips, highway transit, and personal chauffeur"},
            {"name": "Cleaner", "desc": "Deep cleaning, floor scrubbing, sanitization, and housekeeping"},
            {"name": "Gardener", "desc": "Lawn care, hedge trimming, plant pruning, and garden landscaping"},
            {"name": "Caregiver", "desc": "Elderly care, nursing assistance, patient support, and home care"},
            {"name": "AC Technician", "desc": "Air conditioner diagnosis, compressor repair, and refrigerant servicing"},
            {"name": "Technician", "desc": "Appliance repair, electronics, refrigerator and TV maintenance"}
        ]

        skills_map = {}
        for sk_data in canonical_skills:
            sk_obj = db.query(Skill).filter(func.lower(Skill.skill_name) == sk_data["name"].lower()).first()
            if not sk_obj:
                sk_obj = Skill(
                    skill_name=sk_data["name"],
                    description=sk_data["desc"],
                    active_status=True
                )
                db.add(sk_obj)
                db.flush()
            skills_map[sk_data["name"].lower()] = sk_obj

        # Map each service to required skills
        service_skill_links = [
            ("Painting", ["Painter"]),
            ("Electrical work", ["Electrician"]),
            ("Plumbing", ["Plumber"]),
            ("Carpentry", ["Carpenter"]),
            ("Driving", ["Driver"]),
            ("Cleaning", ["Cleaner"]),
            ("Gardening", ["Gardener"]),
            ("Home care", ["Caregiver"]),
            ("Technical repair", ["Technician", "AC Technician"])
        ]

        for s_cat, req_skills in service_skill_links:
            target_svc = db.query(Service).filter(func.lower(Service.name_en) == s_cat.lower()).first()
            if not target_svc:
                target_svc = db.query(Service).filter(func.lower(Service.category) == s_cat.lower()).first()
            if target_svc:
                for req_sk_name in req_skills:
                    sk_obj = skills_map.get(req_sk_name.lower())
                    if sk_obj:
                        existing_map = db.query(ServiceSkillMapping).filter(
                            ServiceSkillMapping.service_id == target_svc.id,
                            ServiceSkillMapping.skill_id == sk_obj.id
                        ).first()
                        if not existing_map:
                            db.add(ServiceSkillMapping(
                                service_id=target_svc.id,
                                skill_id=sk_obj.id,
                                is_required=True
                            ))
        print("[Seed] Canonical Skills catalog and Service-Skill mappings initialized.")

        # ─────────────────────────────────────────────────────────────
        # 6. Seed All 9 Required Professions with Verified Workers
        # ─────────────────────────────────────────────────────────────
        workers_data = [
            # 1. Painter -> Daniel Cruz
            {
                "phone": "9876543220",
                "full_name": "Daniel Cruz",
                "email": "daniel.painter@sakthiseva.app",
                "profession": "Painter",
                "service_categories": ["Painting", "Painter"],
                "skills_description": "Certified master painter with 8 years of residential interior, texture design and exterior waterproofing experience.",
                "verified_skills": ["Interior painting", "Wall painting", "Waterproofing", "Exterior painting"],
                "experience_years": 8,
                "service_area": "Coimbatore & RS Puram",
                "digital_id_number": "SS-WKR-0105",
                "profile_photo_url": "/images/workers/daniel_painter.jpg",
                "average_rating": 4.9,
                "total_jobs_completed": 76,
                "skills_to_seed": [
                    {"name": "Painter", "is_verified": True}
                ]
            },
            # 2. Electrician -> Ravi Sharma (Ravi)
            {
                "phone": "9876543221",
                "full_name": "Ravi Sharma",
                "email": "ravi.electrician@sakthiseva.app",
                "profession": "Electrician",
                "service_categories": ["Electrical work", "Electrician"],
                "skills_description": "Licensed industrial & domestic electrician specializing in 3-phase wiring, breaker boards and home safety installations.",
                "verified_skills": ["Wiring", "Switchboard", "Circuit repair", "Installation"],
                "experience_years": 6,
                "service_area": "Gandhipuram & Peelamedu",
                "digital_id_number": "SS-WKR-0102",
                "profile_photo_url": "/images/workers/ravi_electrician.jpg",
                "average_rating": 4.9,
                "total_jobs_completed": 92,
                "skills_to_seed": [
                    {"name": "Electrician", "is_verified": True}
                ]
            },
            # 3. Plumber -> Arun Kumar (Corrected: Arun Kumar is a Plumber, NOT Carpenter)
            {
                "phone": "9876543222",
                "full_name": "Arun Kumar",
                "email": "arun.plumber@sakthiseva.app",
                "profession": "Plumber",
                "service_categories": ["Plumbing", "Plumber"],
                "skills_description": "Certified plumbing specialist with 7 years of pipe fitting, bathroom leakage repair and sanitary installation.",
                "verified_skills": ["Plumbing", "Plumber", "Pipe leak", "Tap fixing", "Drainage", "Sanitary"],
                "experience_years": 7,
                "service_area": "Chembur",
                "digital_id_number": "SS-WKR-0103",
                "profile_photo_url": "/images/workers/arun_plumber.jpg",
                "average_rating": 4.8,
                "total_jobs_completed": 54,
                "skills_to_seed": [
                    {"name": "Plumber", "is_verified": True}
                ]
            },
            # 4. Carpenter & Painter -> Sarathi (Multi-skilled verified worker)
            {
                "phone": "9876543215",
                "full_name": "Sarathi",
                "email": "sarathi.artisan@sakthiseva.app",
                "profession": "Carpenter",
                "service_categories": ["Carpentry", "Painting", "Carpenter", "Painter"],
                "skills_description": "Multi-skilled artisan verified in both custom carpentry, woodwork and architectural wall painting.",
                "verified_skills": ["Carpentry", "Carpenter", "Woodwork", "Furniture", "Painting", "Painter", "Wall painting"],
                "experience_years": 8,
                "service_area": "Coimbatore & Outstation",
                "digital_id_number": "SS-WKR-0108",
                "profile_photo_url": "/images/workers/sarathi_driver.jpg",
                "average_rating": 4.9,
                "total_jobs_completed": 115,
                "skills_to_seed": [
                    {"name": "Carpenter", "is_verified": True},
                    {"name": "Painter", "is_verified": True}
                ]
            },
            # 5. Cleaner -> Meera Nair
            {
                "phone": "9876543223",
                "full_name": "Meera Nair",
                "email": "meera.cleaner@sakthiseva.app",
                "profession": "Cleaner",
                "service_categories": ["Cleaning", "Cleaner"],
                "skills_description": "Hospitality-trained deep sanitization specialist utilizing non-toxic eco cleaners for residential and office spaces.",
                "verified_skills": ["Deep cleaning", "Floor scrubbing", "Sanitization", "Housekeeping"],
                "experience_years": 5,
                "service_area": "Saravanampatti",
                "digital_id_number": "SS-WKR-0104",
                "profile_photo_url": "/images/workers/meera_cleaner.jpg",
                "average_rating": 4.9,
                "total_jobs_completed": 88,
                "skills_to_seed": [
                    {"name": "Cleaner", "is_verified": True}
                ]
            },
            # 6. Gardener -> Ramesh Shinde
            {
                "phone": "9876543224",
                "full_name": "Ramesh Shinde",
                "email": "ramesh.gardener@sakthiseva.app",
                "profession": "Gardener",
                "service_categories": ["Gardening", "Gardener"],
                "skills_description": "Landscape horticulturist adept in lawn aeration, drip irrigation setups, medicinal plant nursing and organic pest control.",
                "verified_skills": ["Gardening", "Lawn care", "Plant pruning", "Soil care", "Landscaping"],
                "experience_years": 9,
                "service_area": "Singanallur",
                "digital_id_number": "SS-WKR-0106",
                "profile_photo_url": "/images/workers/ramesh_gardener.jpg",
                "average_rating": 4.9,
                "total_jobs_completed": 62,
                "skills_to_seed": [
                    {"name": "Gardener", "is_verified": True}
                ]
            },
            # 7. Caregiver -> Dr. Anjali Mehta
            {
                "phone": "9876543225",
                "full_name": "Dr. Anjali Mehta",
                "email": "anjali.caregiver@sakthiseva.app",
                "profession": "Caregiver",
                "service_categories": ["Home care", "Caregiver"],
                "skills_description": "Certified nursing specialist delivering compassionate elderly bedside care, stroke rehabilitation and mobility therapy.",
                "verified_skills": ["Caregiver", "Nursing", "Elderly care", "Home care", "Patient care", "Daily assistance"],
                "experience_years": 10,
                "service_area": "Race Course & Town Hall",
                "digital_id_number": "SS-WKR-0107",
                "profile_photo_url": "/images/workers/anjali_caregiver.jpg",
                "average_rating": 5.0,
                "total_jobs_completed": 130,
                "skills_to_seed": [
                    {"name": "Caregiver", "is_verified": True}
                ]
            },
            # 8. Technician -> Amit Chintale
            {
                "phone": "9876543226",
                "full_name": "Amit Chintale",
                "email": "amit.technician@sakthiseva.app",
                "profession": "Technician",
                "service_categories": ["Technical repair", "Technician", "Appliance Repair"],
                "skills_description": "Factory-certified appliance diagnostic engineer handling inverter AC gas charging, refrigerator PCB repair and washing machine motors.",
                "verified_skills": ["Technician", "Appliance repair", "AC service", "Electronics", "Laptop repair", "Technical repair"],
                "experience_years": 6,
                "service_area": "Ramanathapuram",
                "digital_id_number": "SS-WKR-0109",
                "profile_photo_url": "/images/workers/amit_tech.jpg",
                "average_rating": 4.9,
                "total_jobs_completed": 104,
                "skills_to_seed": [
                    {"name": "Technician", "is_verified": True}
                ]
            },
            # 9. Test Worker with UNVERIFIED skill (For Test 5 compliance)
            {
                "phone": "9876543230",
                "full_name": "Karthik Raj",
                "email": "karthik.unverified@sakthiseva.app",
                "profession": "Plumber",
                "service_categories": ["Plumbing", "Plumber"],
                "skills_description": "Apprentice plumber with pending documentation.",
                "verified_skills": [],
                "experience_years": 1,
                "service_area": "RS Puram",
                "digital_id_number": "SS-WKR-0110",
                "profile_photo_url": "/images/workers/karthik.jpg",
                "average_rating": 4.0,
                "total_jobs_completed": 0,
                "skills_to_seed": [
                    {"name": "Plumber", "is_verified": False, "status": "pending", "exp": 1}
                ]
            },
            # 10. Multi-Skilled Worker -> Kavita Sharma (Plumber & Electrician verified, Caregiver unverified)
            {
                "phone": "9876543235",
                "full_name": "Kavita Sharma",
                "email": "kavita.sharma@sakthiseva.app",
                "profession": "Plumber & Electrician",
                "service_categories": ["Plumbing", "Electrical work"],
                "skills_description": "Certified female multi-skilled artisan specializing in residential plumbing, tap repair, domestic electrical wiring and switchboards.",
                "verified_skills": ["Plumber", "Plumbing", "Electrician", "Electrical"],
                "experience_years": 5,
                "service_area": "Coimbatore & RS Puram",
                "digital_id_number": "SS-WKR-0112",
                "profile_photo_url": "/images/workers/kavita_multi.jpg",
                "average_rating": 4.9,
                "total_jobs_completed": 42,
                "skills_to_seed": [
                    {"name": "Plumber", "is_verified": True, "status": "approved", "exp": 5},
                    {"name": "Electrician", "is_verified": True, "status": "approved", "exp": 4},
                    {
                        "name": "Caregiver",
                        "is_verified": False,
                        "status": "pending",
                        "exp": 1,
                        "certificate_url": "/certificates/kavita_caregiver_cert.pdf",
                        "assessment_record": {"status": "Practical Assessment Requested", "request_date": "2026-11-20"}
                    }
                ]
            }
        ]

        for w_data in workers_data:
            existing_u = db.query(User).filter(User.phone_number == w_data["phone"]).first()
            if not existing_u:
                new_u = User(
                    firebase_uid=f"usr_{w_data['phone']}",
                    phone_number=w_data["phone"],
                    password_hash=hash_password("password123"),
                    full_name=w_data["full_name"],
                    email=w_data["email"],
                    role=UserRole.worker,
                    is_active=True,
                    is_verified=True,
                    token_version=1
                )
                db.add(new_u)
                db.flush()

                new_wp = WorkerProfile(
                    user_id=new_u.id,
                    profession=w_data["profession"],
                    service_categories=w_data["service_categories"],
                    skills_description=w_data["skills_description"],
                    verified_skills=w_data["verified_skills"],
                    experience_years=w_data["experience_years"],
                    service_area=w_data["service_area"],
                    digital_id_number=w_data["digital_id_number"],
                    profile_photo_url=w_data["profile_photo_url"],
                    average_rating=w_data["average_rating"],
                    total_jobs_completed=w_data["total_jobs_completed"],
                    verification_status=VerificationStatus.approved,
                    is_available=True
                )
                db.add(new_wp)
                db.flush()
                target_user = new_u
                target_wp = new_wp
                print(f"[Seed] Created Worker: {w_data['full_name']} ({w_data['profession']})")
            else:
                target_user = existing_u
                target_user.full_name = w_data["full_name"]
                target_user.email = w_data["email"]
                # Ensure profession and verified skills are populated
                wp = db.query(WorkerProfile).filter(WorkerProfile.user_id == existing_u.id).first()
                if wp:
                    wp.profession = w_data["profession"]
                    wp.service_categories = w_data["service_categories"]
                    wp.verified_skills = w_data["verified_skills"]
                    wp.digital_id_number = wp.digital_id_number or w_data["digital_id_number"]
                    wp.profile_photo_url = wp.profile_photo_url or w_data["profile_photo_url"]
                    wp.verification_status = VerificationStatus.approved
                    wp.is_available = True
                    target_wp = wp
                else:
                    new_wp = WorkerProfile(
                        user_id=existing_u.id,
                        profession=w_data["profession"],
                        service_categories=w_data["service_categories"],
                        skills_description=w_data["skills_description"],
                        verified_skills=w_data["verified_skills"],
                        experience_years=w_data["experience_years"],
                        service_area=w_data["service_area"],
                        digital_id_number=w_data["digital_id_number"],
                        profile_photo_url=w_data["profile_photo_url"],
                        average_rating=w_data["average_rating"],
                        total_jobs_completed=w_data["total_jobs_completed"],
                        verification_status=VerificationStatus.approved,
                        is_available=True
                    )
                    db.add(new_wp)
                    db.flush()
                    target_wp = new_wp

            # Seed explicit WorkerSkill relationship rows for database matching
            for skill_item in w_data.get("skills_to_seed", []):
                s_name = skill_item["name"]
                s_verified = skill_item["is_verified"]
                s_status = skill_item.get("status", "approved" if s_verified else "pending")
                s_exp = skill_item.get("exp", w_data.get("experience_years", 3))
                s_cert = skill_item.get("certificate_url")
                s_assess = skill_item.get("assessment_record")

                # Find associated Service record
                svc = db.query(Service).filter(
                    func.lower(Service.category) == s_name.lower()
                ).first()
                if not svc:
                    svc = db.query(Service).filter(
                        func.lower(Service.name_en) == s_name.lower()
                    ).first()
                if not svc:
                    for candidate_svc in db.query(Service).all():
                        cand_cat = (candidate_svc.category or "").lower()
                        cand_name = (candidate_svc.name_en or "").lower()
                        s_lower = s_name.lower()
                        if s_lower in cand_cat or cand_cat in s_lower or s_lower in cand_name or cand_name in s_lower:
                            svc = candidate_svc
                            break

                # Find matching Skill catalog record
                sk_cat = skills_map.get(s_name.lower())
                if not sk_cat:
                    sk_cat = db.query(Skill).filter(func.lower(Skill.skill_name) == s_name.lower()).first()

                existing_ws = db.query(WorkerSkill).filter(
                    WorkerSkill.worker_id == target_user.id,
                    func.lower(WorkerSkill.skill_name) == s_name.lower()
                ).first()

                if not existing_ws:
                    ws = WorkerSkill(
                        worker_id=target_user.id,
                        worker_profile_id=target_wp.id,
                        skill_id=sk_cat.id if sk_cat else None,
                        service_id=svc.id if svc else None,
                        skill_name=s_name,
                        experience_years=s_exp,
                        verification_status=s_status,
                        is_verified=s_verified,
                        certificate_url=s_cert,
                        assessment_record=s_assess,
                        verified_at=datetime.utcnow() if s_verified else None
                    )
                    db.add(ws)
                else:
                    existing_ws.is_verified = s_verified
                    existing_ws.verification_status = s_status
                    existing_ws.experience_years = s_exp
                    existing_ws.worker_profile_id = target_wp.id
                    if sk_cat:
                        existing_ws.skill_id = sk_cat.id
                    if svc:
                        existing_ws.service_id = svc.id
                    if s_cert:
                        existing_ws.certificate_url = s_cert
                    if s_assess:
                        existing_ws.assessment_record = s_assess
                    if s_verified and not existing_ws.verified_at:
                        existing_ws.verified_at = datetime.utcnow()

        # Also seed WorkerSkill for Robert Miller (Plumber Demo)
        rm_u = db.query(User).filter(User.phone_number == "9876543211").first()
        if rm_u and rm_u.worker_profile:
            rm_plumb = db.query(Service).filter(func.lower(Service.category) == "plumbing").first()
            plumb_sk = skills_map.get("plumber")
            existing_rm_skill = db.query(WorkerSkill).filter(
                WorkerSkill.worker_id == rm_u.id,
                func.lower(WorkerSkill.skill_name) == "plumber"
            ).first()
            if not existing_rm_skill:
                db.add(WorkerSkill(
                    worker_id=rm_u.id,
                    worker_profile_id=rm_u.worker_profile.id,
                    skill_id=plumb_sk.id if plumb_sk else None,
                    service_id=rm_plumb.id if rm_plumb else None,
                    skill_name="Plumber",
                    experience_years=5,
                    verification_status="approved",
                    is_verified=True,
                    verified_at=datetime.utcnow()
                ))
            else:
                existing_rm_skill.is_verified = True
                existing_rm_skill.verification_status = "approved"
                if plumb_sk:
                    existing_rm_skill.skill_id = plumb_sk.id

        db.commit()
        print("[Seed] All required services and qualified workers successfully seeded.")
    except Exception as e:
        db.rollback()
        print(f"[Seed Error] {e}")
    finally:
        db.close()

if __name__ == "__main__":
    seed_defaults()
