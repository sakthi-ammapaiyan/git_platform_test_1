"""
Sakthi Seva – Phase 3 Seed Script
Populates cooperative societies, welfare schemes, sample welfare applications,
grievance redressal tickets, and AI pricing proposals.
"""
import uuid
from datetime import datetime, timedelta

try:
    from database import SessionLocal, engine, Base
    from models import (
        User, UserRole, CooperativeSociety, WelfareBenefit,
        WelfareApplication, WorkerGrievance, AIPricingProposal,
        AIModelPerformance, WorkerWelfare, WorkerProfile
    )
    from security import hash_password
except ImportError:
    from fastapi_backend.database import SessionLocal, engine, Base
    from fastapi_backend.models import (
        User, UserRole, CooperativeSociety, WelfareBenefit,
        WelfareApplication, WorkerGrievance, AIPricingProposal,
        AIModelPerformance, WorkerWelfare, WorkerProfile
    )
    from fastapi_backend.security import hash_password

def seed_phase3():
    # Ensure all tables exist
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        # Ensure Admin User exists
        admin_user = db.query(User).filter(User.role == UserRole.admin).first()
        if not admin_user:
            admin_user = User(
                phone_number="9876500001",
                full_name="Sakthi Seva Cooperative Admin",
                role=UserRole.admin,
                email="admin@sakthiseva.in",
                is_verified=True,
                password_hash=hash_password("AdminSecurePass_2026!")
            )
            db.add(admin_user)
            db.commit()
            print("[Phase 3 Seed] Created Admin User: admin@sakthiseva.in / 9876500001")

        print("[Phase 3 Seed] Seeding Cooperative Societies...")
        coops_data = [
            {
                "registration_number": "TN/CBE/CS-401",
                "name": "Coimbatore District Labour Cooperative Society Ltd.",
                "district": "Coimbatore",
                "state": "Tamil Nadu",
                "address": "124, Dr. Nanjappa Road, Gandhipuram, Coimbatore - 641018",
                "president_name": "K. Ramanathan",
                "secretary_name": "S. Murugesan",
                "contact_phone": "0422-2233445",
                "contact_email": "cbe.coop@sakthiseva.in",
                "commission_rate": 5.0,
                "welfare_fund_rate": 3.0,
                "total_workers": 45
            },
            {
                "registration_number": "TN/MDU/CS-208",
                "name": "Madurai Central Cooperative Labour Contract Society",
                "district": "Madurai",
                "state": "Tamil Nadu",
                "address": "52, West Veli Street, Madurai - 625001",
                "president_name": "P. Thangavel",
                "secretary_name": "V. Selvaraj",
                "contact_phone": "0452-2345678",
                "contact_email": "mdu.coop@sakthiseva.in",
                "commission_rate": 5.0,
                "welfare_fund_rate": 3.0,
                "total_workers": 38
            },
            {
                "registration_number": "TN/CHN/CS-105",
                "name": "Greater Chennai Metropolis Workers Cooperative Federation",
                "district": "Chennai",
                "state": "Tamil Nadu",
                "address": "18, Rajaji Salai, George Town, Chennai - 600001",
                "president_name": "M. Arumugam",
                "secretary_name": "K. Meenakshi",
                "contact_phone": "044-25341234",
                "contact_email": "chn.coop@sakthiseva.in",
                "commission_rate": 6.0,
                "welfare_fund_rate": 3.0,
                "total_workers": 85
            }
        ]

        for c_info in coops_data:
            existing = db.query(CooperativeSociety).filter(
                CooperativeSociety.registration_number == c_info["registration_number"]
            ).first()
            if not existing:
                db.add(CooperativeSociety(**c_info))
        db.commit()

        print("[Phase 3 Seed] Seeding Welfare Benefits...")
        benefits_data = [
            {
                "name": "Accident & Disability Cover",
                "code": "ACC_COVER",
                "description": "Cooperative insurance protection up to ₹2,00,000 for work-related accidental injuries.",
                "max_amount": 200000.0,
                "eligibility_criteria": "Minimum 15 completed service jobs with 4.0+ rating."
            },
            {
                "name": "Children Education Scholarship",
                "code": "CHILD_EDU",
                "description": "Annual grant for school/college tuition fees for children of active cooperative workers.",
                "max_amount": 15000.0,
                "eligibility_criteria": "Active membership for 6+ months in the district cooperative society."
            },
            {
                "name": "Safety Gear & Tool Replacement Subsidy",
                "code": "TOOL_SUBSIDY",
                "description": "50% reimbursement for safety boots, insulated tools, voltage testers, and PPE gear.",
                "max_amount": 5000.0,
                "eligibility_criteria": "Annual safety audit compliance."
            },
            {
                "name": "Emergency Medical Relief Grant",
                "code": "MED_RELIEF",
                "description": "Immediate financial aid for critical medical treatments and hospitalization.",
                "max_amount": 25000.0,
                "eligibility_criteria": "Doctor prescription and valid hospital admission proof."
            }
        ]

        for b_info in benefits_data:
            existing = db.query(WelfareBenefit).filter(WelfareBenefit.code == b_info["code"]).first()
            if not existing:
                db.add(WelfareBenefit(**b_info))
        db.commit()

        # Find a worker user to link sample welfare data
        worker_user = db.query(User).filter(User.role == UserRole.worker).first()
        if worker_user:
            print(f"[Phase 3 Seed] Linking sample welfare & emergency info for worker: {worker_user.full_name}")
            welfare = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == worker_user.id).first()
            if not welfare:
                welfare = WorkerWelfare(
                    worker_id=worker_user.id,
                    insurance_policy_number="TNGIG-641018-MED",
                    insurance_provider="Tamil Nadu Gig Workers Welfare Board",
                    insurance_status="active",
                    welfare_fund_balance=2450.0,
                    emergency_contact_name="Lakshmi",
                    emergency_contact_phone="9876543211",
                    emergency_contact_relationship="Spouse",
                    blood_group="B+",
                    safety_kit_issued=True
                )
                db.add(welfare)
            else:
                welfare.emergency_contact_name = "Lakshmi"
                welfare.emergency_contact_phone = "9876543211"
                welfare.emergency_contact_relationship = "Spouse"
                welfare.blood_group = "B+"
                welfare.safety_kit_issued = True

            # Add sample application
            existing_app = db.query(WelfareApplication).filter(WelfareApplication.worker_id == worker_user.id).first()
            if not existing_app:
                db.add(WelfareApplication(
                    worker_id=worker_user.id,
                    benefit_type="Safety Gear & Tool Replacement Subsidy",
                    amount_requested=3500.0,
                    amount_approved=3500.0,
                    reason="Purchased ISI certified insulated screwdriver kit and safety electrical boots.",
                    status="approved",
                    admin_remarks="Receipt verified with vendor; approved by cooperative board."
                ))

            # Add sample grievance
            existing_grievance = db.query(WorkerGrievance).filter(WorkerGrievance.worker_id == worker_user.id).first()
            if not existing_grievance:
                db.add(WorkerGrievance(
                    worker_id=worker_user.id,
                    category="unfair_rating",
                    subject="Customer rated 1-star due to pre-existing wall dampness",
                    description="Customer requested socket replacement but rated poorly due to pre-existing masonry issue outside work scope.",
                    status="resolved",
                    resolution_notes="Dispute reviewed by helpline mediator; customer admitted error and rating weight removed."
                ))

            db.commit()

        print("[Phase 3 Seed] Seeding AI Pricing Proposals...")
        proposals_data = [
            {
                "service_category": "Electrician",
                "job_complexity": "standard",
                "location": "Coimbatore",
                "suggested_min_price": 249.0,
                "suggested_base_price": 299.0,
                "suggested_max_price": 379.0,
                "historical_avg_price": 299.0,
                "market_demand_factor": 1.0,
                "status": "approved",
                "admin_notes": "Ratified by cooperative executive council."
            },
            {
                "service_category": "Electrician",
                "job_complexity": "emergency",
                "location": "Coimbatore",
                "suggested_min_price": 599.0,
                "suggested_base_price": 699.0,
                "suggested_max_price": 849.0,
                "historical_avg_price": 299.0,
                "market_demand_factor": 2.2,
                "status": "proposed",
                "admin_notes": "Under review for monsoon surge rates."
            },
            {
                "service_category": "Plumber",
                "job_complexity": "moderate",
                "location": "Coimbatore",
                "suggested_min_price": 299.0,
                "suggested_base_price": 349.0,
                "suggested_max_price": 449.0,
                "historical_avg_price": 249.0,
                "market_demand_factor": 1.35,
                "status": "approved",
                "admin_notes": "Standard pipe fitting rate approved."
            }
        ]

        for p_info in proposals_data:
            existing = db.query(AIPricingProposal).filter(
                AIPricingProposal.service_category == p_info["service_category"],
                AIPricingProposal.job_complexity == p_info["job_complexity"]
            ).first()
            if not existing:
                db.add(AIPricingProposal(**p_info))
        db.commit()

        print("[Phase 3 Seed] Phase 3 Seed completed successfully!")
    finally:
        db.close()

if __name__ == "__main__":
    seed_phase3()
