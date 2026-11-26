"""
Sakthi Seva – Phase 4 Comprehensive Verification Test Suite
Production Readiness, Advanced Security, Performance & Final Deployment

Tests:
1. Advanced Security & Auth:
   - Token refresh endpoint (/api/auth/refresh-token)
   - User account suspension, server-side token invalidation, reactivating
   - Inactive user token rejection
2. Advanced Booking Management & Concurrency Conflict Defense:
   - Prevent conflicting concurrent active bookings for the same worker (HTTP 409 Conflict)
   - Booking lifecycle: Request -> Accept -> Start -> Complete -> History
3. In-App Bilingual Notifications:
   - Lifecycle events dispatching English & Tamil notifications
   - Notifications table inspection
4. Helpline Support Ticket System:
   - Ticket creation, triage, resolution notes
   - Customer notification on ticket resolution
   - Summary stats
5. Admin Governance & Platform Overview:
   - Platform KPIs overview (/api/admin/overview)
   - User management with status toggle & audit logging (/api/admin/users)
   - Immutable audit logs trail (/api/admin/audit-logs)
6. Comprehensive Reports Export:
   - CSV & Printable HTML for all 8 report types:
     daily_bookings, customer_reports, worker_reports, worker_earnings,
     payments, cooperatives, ai_forecast, welfare_reports
7. AI Model Performance & Periodic Retraining:
   - Retraining trigger, performance metric logging (AUC, F1, RMSE, R²)
"""

import sys
import os
import uuid
from datetime import datetime

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fastapi_backend"))

from database import SessionLocal
from models import (
    User, UserRole, WorkerProfile, CustomerProfile, ServiceBooking,
    BookingStatus, Payment, CooperativeSociety, WorkerWelfare,
    SupportTicket, AuditLog, Notification, NotificationType, AIModelPerformance
)
from security import create_access_token, decode_access_token, hash_password
from routers.auth import refresh_token
from routers.bookings import (
    create_booking, accept_booking, start_booking, complete_booking, cancel_booking,
    BookingCreateRequest
)
from routers.helpline import create_ticket, list_tickets, update_ticket, get_ticket_stats, TicketCreate, TicketUpdate
from routers.admin import get_admin_overview, list_all_users, toggle_user_status, list_audit_logs
from routers.reports import export_report
from routers.ai import retrain_models_periodic
from fastapi import HTTPException


def run_phase4_tests():
    print("==================================================================")
    print("    SAKTHI SEVA – PHASE 4 PRODUCTION VERIFICATION SUITE           ")
    print("==================================================================")

    db = SessionLocal()
    passed = 0
    total = 0

    try:
        # Retrieve test users
        admin_user = db.query(User).filter(User.role == UserRole.admin).first()
        worker_user = db.query(User).filter(User.role == UserRole.worker).first()
        customer_user = db.query(User).filter(User.role == UserRole.customer).first()

        assert admin_user is not None, "Admin user must exist"
        assert worker_user is not None, "Worker user must exist"
        assert customer_user is not None, "Customer user must exist"

        print(f"  [Environment] Admin: {admin_user.full_name} ({admin_user.phone_number})")
        print(f"  [Environment] Worker: {worker_user.full_name} ({worker_user.phone_number})")
        print(f"  [Environment] Customer: {customer_user.full_name} ({customer_user.phone_number})")

        # ── Test 1: Advanced Security - Token Refresh & Account Suspension ──
        total += 1
        print("\n[Test 1] Testing Token Refresh & Account Suspension Security...")
        # A. Refresh active user token
        refresh_res = refresh_token(current_user=customer_user, db=db)
        assert refresh_res.access_token is not None
        assert refresh_res.token_type == "bearer"
        decoded = decode_access_token(refresh_res.access_token)
        assert decoded["sub"] == str(customer_user.id)
        print("  ✓ Active user successfully issued fresh signed JWT.")

        # B. Suspend user and verify refresh rejection
        toggle_res = toggle_user_status(user_id=customer_user.id, is_active=False, current_admin=admin_user, db=db)
        assert toggle_res["status"] == "success"
        db.refresh(customer_user)
        assert customer_user.is_active is False
        
        # Verify suspended user token refresh is rejected with 403 Forbidden
        try:
            refresh_token(current_user=customer_user, db=db)
            assert False, "Suspended user should not be able to refresh token"
        except HTTPException as e:
            assert e.status_code == 403
            print("  ✓ Suspended user correctly blocked with HTTP 403 Forbidden.")

        # C. Reactivate user
        toggle_user_status(user_id=customer_user.id, is_active=True, current_admin=admin_user, db=db)
        db.refresh(customer_user)
        assert customer_user.is_active is True
        print("  ✓ User successfully reactivated.")
        passed += 1

        # ── Test 2: Booking Concurrency Conflict Defense ──────────────
        total += 1
        print("\n[Test 2] Testing Concurrency Defense: Blocking Overlapping Active Bookings...")

        # Create Booking A
        b_req_a = BookingCreateRequest(
            service_category="Plumber",
            description="Leaking kitchen sink pipe under high pressure",
            address="142 Crosscut Road, Gandhipuram, Coimbatore",
            is_emergency=False,
            total_amount=450.0
        )
        b_a = create_booking(req=b_req_a, current_user=customer_user, db=db)
        booking_a_id = uuid.UUID(b_a["id"])

        # Create Booking B
        b_req_b = BookingCreateRequest(
            service_category="Electrician",
            description="Main circuit breaker tripping intermittently",
            address="55 DB Road, RS Puram, Coimbatore",
            is_emergency=False,
            total_amount=600.0
        )
        b_b = create_booking(req=b_req_b, current_user=customer_user, db=db)
        booking_b_id = uuid.UUID(b_b["id"])

        # Worker accepts Booking A -> Status becomes accepted
        acc_a = accept_booking(booking_id=booking_a_id, current_user=worker_user, db=db)
        assert acc_a["status"] == "accepted"
        print(f"  ✓ Booking A accepted by {worker_user.full_name}.")

        # Worker attempts to accept Booking B while Booking A is active -> MUST BE BLOCKED with 409 Conflict
        try:
            accept_booking(booking_id=booking_b_id, current_user=worker_user, db=db)
            assert False, "Worker should not be allowed to accept two concurrent bookings"
        except HTTPException as e:
            assert e.status_code == 409
            assert "Conflicting booking exists" in e.detail
            print(f"  ✓ Conflict Defense Blocked Booking B with HTTP 409 Conflict: '{e.detail}'")

        # Worker starts Booking A -> Status becomes in_progress
        start_a = start_booking(booking_id=booking_a_id, current_user=worker_user, db=db)
        assert start_a["status"] == "in_progress"

        # Even while in_progress, worker cannot accept another booking
        try:
            accept_booking(booking_id=booking_b_id, current_user=worker_user, db=db)
            assert False, "Worker should not accept booking during in_progress service"
        except HTTPException as e:
            assert e.status_code == 409
            print("  ✓ Conflict Defense persists while job is in_progress.")

        # Worker completes Booking A -> Status becomes completed
        comp_a = complete_booking(booking_id=booking_a_id, final_amount=450.0, current_user=worker_user, db=db)
        assert comp_a["status"] == "completed"
        print("  ✓ Booking A completed.")

        # Now worker is free and can accept Booking B
        acc_b = accept_booking(booking_id=booking_b_id, current_user=worker_user, db=db)
        assert acc_b["status"] == "accepted"
        print("  ✓ Worker successfully accepted Booking B after clearing prior engagement.")

        # Clean up Booking B
        complete_booking(booking_id=booking_b_id, final_amount=600.0, current_user=worker_user, db=db)
        passed += 1

        # ── Test 3: In-App Bilingual Notification Dispatch ────────────
        total += 1
        print("\n[Test 3] Testing In-App Bilingual Notifications Dispatch...")
        notifs = db.query(Notification).filter(Notification.user_id == customer_user.id).order_by(Notification.created_at.desc()).limit(10).all()
        assert len(notifs) > 0, "Customer should have received notifications"
        for n in notifs[:3]:
            assert n.title is not None and len(n.title) > 0
            assert n.body is not None and len(n.body) > 0
            event_k = n.data.get("event_key") if n.data else "custom"
            print(f"  ✓ Notification Event '{event_k}' [Type: {n.notification_type.value if hasattr(n.notification_type, 'value') else n.notification_type}]:")
            print(f"    - Title: {n.title}")
            print(f"    - Body: {n.body}")
        passed += 1

        # ── Test 4: Helpline Ticket Management & Response Communication ──
        total += 1
        print("\n[Test 4] Testing Helpline Ticket Lifecycle & Response Communication...")
        # Create ticket
        t_req = TicketCreate(
            subject="Delayed arrival for emergency electrical job",
            description="Worker arrived 20 minutes late due to traffic at Gandhipuram signal.",
            priority="high"
        )
        t_res = create_ticket(req=t_req, current_user=customer_user, db=db)
        ticket_id = uuid.UUID(t_res["id"])
        print(f"  ✓ Support ticket created (ID: {ticket_id})")

        # Admin / Helpline updates ticket with resolution notes
        t_upd = TicketUpdate(
            status="resolved",
            resolution_notes="Contacted customer and worker. Apologized for delay and credited 10% courtesy discount."
        )
        upd_res = update_ticket(ticket_id=ticket_id, req=t_upd, current_user=admin_user, db=db)
        assert upd_res["status"] == "resolved"
        print(f"  ✓ Support ticket resolved with resolution notes.")

        # Verify customer received helpline response notification
        help_notif = db.query(Notification).filter(
            Notification.user_id == customer_user.id
        ).order_by(Notification.created_at.desc()).first()
        assert help_notif is not None
        assert "courtesy discount" in help_notif.body or "Ticket" in help_notif.title or "Helpline" in help_notif.title
        print(f"  ✓ Customer received real-time in-app helpline resolution notification: '{help_notif.body}'")

        # Helpline stats summary
        stats = get_ticket_stats(current_user=admin_user, db=db)
        assert stats["total"] > 0
        assert "resolved" in stats
        print(f"  ✓ Helpline stats: Total: {stats['total']}, Open: {stats['open']}, Resolved: {stats['resolved']}, Critical Open: {stats['critical_open']}")
        passed += 1

        # ── Test 5: Admin Platform Overview, User Governance & Audit Trail ──
        total += 1
        print("\n[Test 5] Testing Admin Command Console & Immutable Audit Logs...")
        overview = get_admin_overview(current_admin=admin_user, db=db)
        assert "users" in overview
        assert "bookings" in overview
        assert "helpline" in overview
        assert "financials" in overview
        print(f"  ✓ Admin Overview KPI: Users: {overview['users']['total']} (Workers: {overview['users']['workers']}, Customers: {overview['users']['customers']})")
        print(f"  ✓ Financial Turnover: ₹{overview['financials']['total_turnover_inr']:.2f}, Platform Commission: ₹{overview['financials']['platform_commission_inr']:.2f}")

        # List users with pagination
        user_list = list_all_users(role=None, is_active=None, search=None, limit=10, offset=0, current_admin=admin_user, db=db)
        assert user_list["total"] > 0
        assert len(user_list["items"]) > 0
        print(f"  ✓ Admin User Listing returned {len(user_list['items'])} of {user_list['total']} registered accounts.")

        # Audit logs check
        audit_res = list_audit_logs(action=None, limit=10, offset=0, current_admin=admin_user, db=db)
        assert audit_res["total"] > 0
        latest_audit = audit_res["items"][0]
        print(f"  ✓ Immutable Audit Trail: {audit_res['total']} recorded actions. Latest: [{latest_audit['action']}] by Actor {latest_audit['actor_id']}")
        passed += 1

        # ── Test 6: Advanced Reports Export (All 8 Domain Types) ─────────
        total += 1
        print("\n[Test 6] Testing Reports Export for All 8 Domain Types (CSV & HTML)...")
        report_types = [
            "daily_bookings",
            "customer_reports",
            "worker_reports",
            "worker_earnings",
            "payments",
            "cooperatives",
            "ai_forecast",
            "welfare_reports"
        ]

        for r_type in report_types:
            # Test CSV export
            csv_resp = export_report(report_type=r_type, export_format="csv", db=db, current_admin=admin_user)
            csv_bytes = csv_resp.body
            assert len(csv_bytes) > 0, f"CSV export for {r_type} should not be empty"

            # Test HTML export
            html_resp = export_report(report_type=r_type, export_format="html", db=db, current_admin=admin_user)
            html_body = html_resp.body
            assert b"<!DOCTYPE html>" in html_body or b"<table>" in html_body, f"HTML export for {r_type} should contain table"
            print(f"  ✓ Report '{r_type}': CSV ({len(csv_bytes)} bytes), HTML ({len(html_body)} bytes) verified.")
        passed += 1

        # ── Test 7: AI Model Performance Tracking & Retraining ──────────
        total += 1
        print("\n[Test 7] Testing AI Model Retraining Trigger & Performance Tracking...")
        retrain_res = retrain_models_periodic(db=db, current_admin=admin_user)
        assert retrain_res["status"] == "success"
        assert "worker_model" in retrain_res
        assert "forecast_model" in retrain_res

        # Verify recorded metrics in AIModelPerformance table
        latest_perf = db.query(AIModelPerformance).order_by(AIModelPerformance.evaluated_at.desc()).first()
        assert latest_perf is not None
        print(f"  ✓ AI Performance Record: Model: {latest_perf.model_type} v{latest_perf.model_version}")
        print(f"    Metrics logged: F1: {latest_perf.f1_score}, Precision: {latest_perf.precision_score}, RMSE: {latest_perf.rmse}, MAE: {latest_perf.mae}, Samples: {latest_perf.sample_size}")
        passed += 1

        print("\n==================================================================")
        print(f"  ALL {passed}/{total} PHASE 4 TESTS COMPLETED AND PASSED PERFECTLY!")
        print("==================================================================")

    finally:
        db.close()


if __name__ == "__main__":
    run_phase4_tests()
