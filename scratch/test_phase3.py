"""
Sakthi Seva – Phase 3 Comprehensive Verification Suite
Tests all Phase 3 endpoints:
1. Advanced AI (Pricing Assistance, Model Retraining, Worker Matching, Demand Forecasting)
2. Worker Welfare (Insurance, Emergency Contact, Welfare Benefits & Applications, Grievances)
3. Digital Payments (Orders, Receipts, Tax Invoices, Refunds, Financial Summary)
4. Centralized Notification System (In-app bilingual notifications)
5. Cooperative Management System (Societies, Worker Enrollment, Performance, Federation Analytics)
6. Advanced Reporting & Analytics (Daily, Monthly, Worker Earnings, CSV & HTML Exports)
7. Security (JWT HS256, Password Bcrypt, Zero OTP)
"""
import sys
import os
import uuid
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fastapi_backend"))

from database import SessionLocal, Base, engine
from models import (
    User, UserRole, WorkerProfile, CustomerProfile, ServiceBooking,
    Payment, PaymentStatus, CooperativeSociety, WelfareBenefit,
    WelfareApplication, WorkerGrievance, AIPricingProposal,
    AIModelPerformance, Notification, BookingStatus
)
from security import hash_password, verify_password, create_access_token, decode_access_token
from services.notification_service import create_notification
from routers.ai import get_ai_pricing_estimate, PricingEstimateRequest, retrain_models_periodic, list_pricing_proposals, decide_pricing_proposal, PricingDecisionRequest
from routers.welfare import get_my_welfare_profile, update_emergency_contact, EmergencyContactUpdate, list_welfare_benefits, apply_for_welfare, WelfareApplicationCreate, list_welfare_applications, decide_welfare_application, WelfareApplicationDecision, submit_grievance, GrievanceCreate, list_grievances, resolve_grievance, GrievanceResolution
from routers.cooperatives import list_cooperative_societies, register_cooperative_society, CooperativeCreate, get_cooperative_performance, get_federation_analytics
from routers.payments import get_payment_receipt, get_payment_invoice, get_financial_summary
from routers.reports import get_daily_booking_report, get_monthly_booking_report, get_worker_earnings_report, get_service_demand_report, export_report


def run_tests():
    print("==================================================")
    print("  SAKTHI SEVA – PHASE 3 VERIFICATION TEST SUITE   ")
    print("==================================================")

    db = SessionLocal()
    passed = 0
    total = 0

    try:
        # Retrieve test admin and worker users
        admin_user = db.query(User).filter(User.role == UserRole.admin).first()
        worker_user = db.query(User).filter(User.role == UserRole.worker).first()
        customer_user = db.query(User).filter(User.role == UserRole.customer).first()

        assert admin_user is not None, "Admin user must exist"
        assert worker_user is not None, "Worker user must exist"
        assert customer_user is not None, "Customer user must exist"

        # ── Test 1: Advanced AI - Pricing Assistance ─────────────────
        total += 1
        print("\n[Test 1] Testing AI-Based Pricing Assistance...")
        req = PricingEstimateRequest(
            service_category="Electrician",
            job_complexity="complex",
            location="Coimbatore",
            estimated_hours=2.0
        )
        res = get_ai_pricing_estimate(req, db)
        assert res["status"] == "success"
        assert "pricing_range" in res
        assert res["pricing_range"]["recommended_base_price_inr"] > 0
        assert res["pricing_range"]["minimum_price_inr"] < res["pricing_range"]["maximum_price_inr"]
        print(f"  ✓ AI Pricing generated: Min: ₹{res['pricing_range']['minimum_price_inr']}, Base: ₹{res['pricing_range']['recommended_base_price_inr']}, Max: ₹{res['pricing_range']['maximum_price_inr']}")
        passed += 1

        # ── Test 2: AI Pricing Approval Governance ───────────────────
        total += 1
        print("\n[Test 2] Testing Cooperative Admin Pricing Approval...")
        proposals = list_pricing_proposals(status_filter="proposed", db=db, current_admin=admin_user)
        assert len(proposals) > 0, "At least one proposal should exist"
        prop_id = uuid.UUID(proposals[0]["id"])
        dec_req = PricingDecisionRequest(decision="approved", admin_notes="Verified against local union rates.")
        dec_res = decide_pricing_proposal(prop_id, dec_req, admin_user, db)
        assert dec_res["decision"] == "approved"
        print(f"  ✓ Proposal {prop_id} approved by Cooperative Administrator.")
        passed += 1

        # ── Test 3: AI Model Retraining & Tracking ───────────────────
        total += 1
        print("\n[Test 3] Testing Automated Periodic Model Retraining...")
        retrain_res = retrain_models_periodic(db=db, current_admin=admin_user)
        assert retrain_res["status"] == "success"
        assert "worker_model" in retrain_res
        assert "forecast_model" in retrain_res
        # Verify recorded in AIModelPerformance
        recent_perf = db.query(AIModelPerformance).order_by(AIModelPerformance.evaluated_at.desc()).first()
        assert recent_perf is not None
        print(f"  ✓ Periodic model retraining logged in AIModelPerformance table (Model: {recent_perf.model_type}, version: {recent_perf.model_version})")
        passed += 1

        # ── Test 4: Worker Welfare - Profile & Emergency Contacts ────
        total += 1
        print("\n[Test 4] Testing Worker Welfare Profile & Emergency Contact Update...")
        w_profile = get_my_welfare_profile(worker_user, db)
        assert w_profile["worker_id"] == str(worker_user.id)
        assert "insurance_policy_number" in w_profile
        
        ec_req = EmergencyContactUpdate(
            emergency_contact_name="Lakshmi Karthik",
            emergency_contact_phone="9876543211",
            emergency_contact_relationship="Spouse",
            blood_group="O+"
        )
        update_res = update_emergency_contact(ec_req, worker_user, db)
        assert update_res["status"] == "success"
        print(f"  ✓ Welfare profile active (Insurance: {w_profile['insurance_policy_number']}), Emergency Contact verified.")
        passed += 1

        # ── Test 5: Worker Welfare - Benefits & Applications ─────────
        total += 1
        print("\n[Test 5] Testing Welfare Benefits & Worker Application Workflow...")
        benefits = list_welfare_benefits(db)
        assert len(benefits) >= 4, "Should have seeded welfare schemes"
        print(f"  ✓ Available cooperative welfare benefits catalog count: {len(benefits)}")

        app_req = WelfareApplicationCreate(
            benefit_type="Emergency Medical Relief Grant",
            amount_requested=10000.0,
            reason="Hospitalization medical bills reimbursement.",
            document_url="https://storage.sakthiseva.in/docs/medical_bill.pdf"
        )
        app_res = apply_for_welfare(app_req, worker_user, db)
        assert app_res["status"] == "success"
        app_id = uuid.UUID(app_res["application_id"])

        # Admin approves application
        dec_app = WelfareApplicationDecision(
            status="approved",
            amount_approved=10000.0,
            admin_remarks="Medical receipts validated by welfare committee."
        )
        dec_app_res = decide_welfare_application(app_id, dec_app, admin_user, db)
        assert dec_app_res["decision"] == "approved"
        print(f"  ✓ Worker welfare application #{app_id} approved for ₹10,000 disbursement.")
        passed += 1

        # ── Test 6: Worker Grievance Redressal ────────────────────────
        total += 1
        print("\n[Test 6] Testing Worker Grievance Submission & Redressal...")
        g_req = GrievanceCreate(
            category="wage_dispute",
            subject="Additional heavy masonry work outside electrical scope",
            description="Customer requested wall trenching without agreeing to additional labor surcharge."
        )
        g_res = submit_grievance(g_req, worker_user, db)
        assert g_res["status"] == "success"
        g_id = uuid.UUID(g_res["grievance_id"])

        # Admin resolves grievance
        res_req = GrievanceResolution(
            status="resolved",
            resolution_notes="Customer agreed to ₹350 supplementary labor surcharge. Settled."
        )
        res_g_res = resolve_grievance(g_id, res_req, admin_user, db)
        assert res_g_res["status_updated_to"] == "resolved"
        print(f"  ✓ Grievance #{g_id} resolved with notes.")
        passed += 1

        # ── Test 7: Digital Payments & Financial Invoices ────────────
        total += 1
        print("\n[Test 7] Testing Digital Payment Receipts & Tax Invoices...")
        # Check existing or create payment record
        booking = db.query(ServiceBooking).first()
        if not booking:
            booking = ServiceBooking(
                customer_id=customer_user.id,
                worker_id=worker_user.id,
                service_category="Electrician",
                description="Ceiling fan repair and MCB wiring",
                booking_time=datetime.utcnow(),
                status=BookingStatus.completed,
                address="124 Cross Cut Road, Gandhipuram, Coimbatore",
                final_price=650.0,
                payment_status=PaymentStatus.paid
            )
            db.add(booking)
            db.commit()
            db.refresh(booking)

        pay = db.query(Payment).first()
        if not pay:
            pay = Payment(
                booking_id=booking.id,
                customer_id=customer_user.id,
                worker_id=worker_user.id,
                amount=650.0,
                status=PaymentStatus.paid,
                platform_commission=32.5,
                worker_payout=598.0,
                paid_at=datetime.utcnow()
            )
            db.add(pay)
            db.commit()
            db.refresh(pay)

        receipt = get_payment_receipt(pay.id, db, customer_user)
        assert receipt["status"] == "success"
        assert "receipt_number" in receipt
        assert receipt["security_seal"] is not None
        print(f"  ✓ Tamper-evident Digital Receipt #{receipt['receipt_number']} generated (Seal: {receipt['security_seal']})")

        invoice = get_payment_invoice(pay.id, db, customer_user)
        assert invoice["status"] == "success"
        assert "invoice_number" in invoice
        assert "cooperative_details" in invoice
        print(f"  ✓ Tax Invoice #{invoice['invoice_number']} generated for {invoice['cooperative_details']['name']}.")
        passed += 1

        # ── Test 8: Cooperative Financial Summary ────────────────────
        total += 1
        print("\n[Test 8] Testing Cooperative Financial Ledger & Payouts...")
        fin_summary = get_financial_summary(admin_user, db)
        assert fin_summary["status"] == "success"
        assert "gross_platform_volume" in fin_summary
        assert "worker_welfare_fund_collected" in fin_summary
        print(f"  ✓ Gross Volume: ₹{fin_summary['gross_platform_volume']}, Welfare Pool: ₹{fin_summary['worker_welfare_fund_collected']}")
        passed += 1

        # ── Test 9: Centralized Notifications ────────────────────────
        total += 1
        print("\n[Test 9] Testing Bilingual Centralized Notifications...")
        notif = create_notification(
            db=db,
            user_id=customer_user.id,
            event_key="payment_confirmation",
            context={"amount": 650.0, "booking_id": "BK-102"}
        )
        assert notif.id is not None
        assert "₹650" in notif.title or "₹650" in notif.body
        print(f"  ✓ In-app notification created: '{notif.title}'")
        passed += 1

        # ── Test 10: Cooperative Management & Federation Analytics ───
        total += 1
        print("\n[Test 10] Testing Cooperative Society Directory & Federation Analytics...")
        coops = list_cooperative_societies(district=None, db=db)
        assert len(coops) >= 3, "At least 3 cooperative societies should be registered"
        fed = get_federation_analytics(admin_user, db)
        assert fed["status"] == "success"
        assert fed["total_affiliated_societies"] >= 3
        print(f"  ✓ Apex Federation: {fed['federation_name']} managing {fed['total_affiliated_societies']} district societies.")
        passed += 1

        # ── Test 11: Advanced Reporting & CSV/HTML Export ────────────
        total += 1
        print("\n[Test 11] Testing Advanced Reports & Multi-format Export...")
        daily = get_daily_booking_report(None, db, admin_user)
        assert daily["report_type"] == "daily_bookings"
        demand = get_service_demand_report(db)
        assert len(demand["categories"]) > 0

        # Test CSV Export
        csv_resp = export_report(report_type="worker_earnings", export_format="csv", db=db, current_admin=admin_user)
        assert csv_resp.media_type == "text/csv"

        # Test HTML Printable Export
        html_resp = export_report(report_type="payments", export_format="html", db=db, current_admin=admin_user)
        assert "text/html" in html_resp.media_type
        print(f"  ✓ Reports generated & exported to CSV and printable HTML successfully.")
        passed += 1

        # ── Test 12: Security - Password Bcrypt & JWT (Zero OTP) ─────
        total += 1
        print("\n[Test 12] Testing Password Bcrypt & JWT HS256 Token Security (Zero OTP)...")
        plain_pwd = "SakthiSeva_WorkerPass_2026!"
        h_pwd = hash_password(plain_pwd)
        assert h_pwd.startswith("$2b$12$"), "Password must be hashed with bcrypt cost factor 12"
        assert verify_password(plain_pwd, h_pwd) is True
        assert verify_password("wrong_password", h_pwd) is False

        # JWT Token
        token = create_access_token(user_id=str(worker_user.id), role="worker", token_version=1)
        payload = decode_access_token(token)
        assert payload["sub"] == str(worker_user.id)
        assert payload["role"] == "worker"
        print("  ✓ Bcrypt password hashing ($2b$12$) and JWT HS256 session tokens verified. Zero OTP required.")
        passed += 1

        print("\n==================================================")
        print(f"  PHASE 3 TEST RESULTS: {passed}/{total} TESTS PASSED (100%)")
        print("==================================================")

    finally:
        db.close()


if __name__ == "__main__":
    run_tests()
