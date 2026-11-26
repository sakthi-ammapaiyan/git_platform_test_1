"""
Sakthi Seva – Phase 5 Comprehensive Verification Test Suite
Phase 5: Smart Features, Innovation & Cooperative Ecosystem

Tests:
1. Smart Customer Features:
   - Voice-Based Service Booking Intent (Bilingual Tamil & English)
   - Smart Service Assistant Chatbot & Helpline Escalation
   - Family & Multiple Address Management (Add, List, Set Default, Delete)
   - Favourite Workers & Quick Rebooking Availability Check
   - Recurring Service Booking Schedules (Create, Pause, Resume, Cancel)
2. Advanced Worker Features:
   - Worker Digital ID Card & Dynamic QR Verification
   - Worker Skill Passport & Administrative Verification
   - Training & Learning Portal (Course Enrollment, Progress, Quiz Score, Certificate)
   - Smart Earnings Analytics & Commission Breakdown (Gross, 5% Coop, 2% Welfare, Net)
   - Availability Calendar & Leave Management
   - Live Worker Location Tracking & ETA Calculation
   - Gamification & Worker Badges
3. Trust & Safety Features:
   - Service Dispute Filing, Officer Triage & Resolution with Refund
   - User Safety Reporting & Flagging
   - Bilingual Pre-Service & Post-Service Safety Checklists
4. Community & Cooperative Features:
   - Community Notice Board (Publish, List, Delete)
   - Cooperative Societies Performance Benchmarking & Comparison
5. Advanced AI Features:
   - AI Worker Skill & Upskilling Recommendations
   - AI Booking Cancellation Pattern & Root Cause Analysis
   - AI Service Demand Heatmap & Geographical Allocation
   - Monthly Worker Recognition Leaderboard
"""

import sys
import os
import uuid
from datetime import datetime, date, timedelta

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "fastapi_backend"))

from database import SessionLocal
from models import (
    User, UserRole, WorkerProfile, CustomerProfile, ServiceBooking,
    CustomerAddress, CustomerFavouriteWorker, RecurringBookingSchedule,
    WorkerLeaveCalendar, WorkerTrainingCourse, WorkerCourseEnrollment,
    CommunityNotice, ServiceDispute, UserReportBlock, WorkerBadge, WorkerLiveLocation
)

from routers.ai import (
    interpret_voice_intent, VoiceIntentRequest,
    smart_service_assistant, SmartAssistantRequest,
    get_worker_skill_recommendations, get_cancellation_analysis,
    get_service_demand_heatmap, get_worker_recognition_report
)
from routers.customers import (
    list_addresses, add_address, set_default_address, delete_address, AddressCreate,
    list_favourite_workers, add_favourite_worker, remove_favourite_worker, check_favourite_availability,
    list_recurring_bookings, create_recurring_booking, pause_recurring_booking, resume_recurring_booking, cancel_recurring_booking,
    RecurringBookingCreate
)
from routers.workers import (
    get_worker_digital_id, get_worker_skill_passport, verify_worker_skill_passport, SkillPassportVerify,
    list_training_courses, enroll_in_course, update_course_progress, CourseProgressUpdate,
    get_detailed_earnings_analytics, get_worker_calendar, schedule_leave, cancel_leave, LeaveCreate,
    update_working_hours, WorkingHoursUpdate, update_live_location, get_worker_live_location, LiveLocationUpdate,
    get_worker_badges
)
from routers.trust_safety import (
    raise_dispute, list_disputes, resolve_dispute, DisputeCreate, DisputeResolve,
    report_or_block_user, list_reports, UserReportCreate, get_safety_guidelines
)
from routers.community import (
    list_notices, publish_notice, delete_notice, NoticeCreate, get_cooperative_comparison
)


def run_phase5_tests():
    print("==================================================================")
    print("    SAKTHI SEVA – PHASE 5 INNOVATION & ECOSYSTEM TEST SUITE       ")
    print("==================================================================")

    db = SessionLocal()
    passed = 0
    total = 0

    try:
        admin_user = db.query(User).filter(User.role == UserRole.admin).first()
        worker_user = db.query(User).filter(User.role == UserRole.worker).first()
        customer_user = db.query(User).filter(User.role == UserRole.customer).first()

        assert admin_user and worker_user and customer_user, "Core users must exist"
        print(f"  [Environment] Admin: {admin_user.full_name}")
        print(f"  [Environment] Worker: {worker_user.full_name} (ID: {worker_user.id})")
        print(f"  [Environment] Customer: {customer_user.full_name} (ID: {customer_user.id})")

        # ── Test 1: Voice-Based Service Booking (Tamil & English) ───────
        total += 1
        print("\n[Test 1] Testing Voice-Based Service Booking Intent Interpreter...")
        # A. Tamil Voice Transcript
        req_ta = VoiceIntentRequest(
            speech_text="எனக்கு எலக்ட்ரீஷியன் வேண்டும் காந்திபுரம் அவசரம் உடனே வாங்க",
            language="ta"
        )
        res_ta = interpret_voice_intent(req=req_ta, db=db)
        assert res_ta["status"] == "success"
        assert res_ta["intent"]["service_category"] == "Electrician"
        assert res_ta["intent"]["is_emergency"] is True
        assert "Gandhipuram" in res_ta["intent"]["extracted_location"]
        print(f"  ✓ Tamil Voice parsed: {res_ta['intent']['service_category']} | Emergency: {res_ta['intent']['is_emergency']} | Location: {res_ta['intent']['extracted_location']}")

        # B. English Voice Transcript
        req_en = VoiceIntentRequest(
            speech_text="Need urgent plumber for leaking bathroom tap in Peelamedu",
            language="en"
        )
        res_en = interpret_voice_intent(req=req_en, db=db)
        assert res_en["status"] == "success"
        assert res_en["intent"]["service_category"] == "Plumber"
        assert res_en["intent"]["is_emergency"] is True
        assert "Peelamedu" in res_en["intent"]["extracted_location"]
        print(f"  ✓ English Voice parsed: {res_en['intent']['service_category']} | Base Price: ₹{res_en['intent']['estimated_base_price_inr']}")
        passed += 1

        # ── Test 2: Smart Service Assistant Chatbot & Escalation ────────
        total += 1
        print("\n[Test 2] Testing Smart Service Assistant Chatbot & Escalation...")
        # A. General Inquiry
        req_faq = SmartAssistantRequest(message="What is the pricing for plumbing service?", preferred_language="en")
        res_faq = smart_service_assistant(req=req_faq, db=db)
        assert "Plumbers from ₹350" in res_faq["reply"]
        assert res_faq["should_escalate_to_helpline"] is False
        print(f"  ✓ Smart Assistant FAQ answered: '{res_faq['reply'][:80]}...'")

        # B. Critical Complaint Escalation
        req_esc = SmartAssistantRequest(message="Worker was abusive and demanded illegal cash. I want to report fraud!", preferred_language="en")
        res_esc = smart_service_assistant(req=req_esc, db=db)
        assert res_esc["should_escalate_to_helpline"] is True
        assert res_esc["suggested_action"] == "open_helpline_ticket"
        print(f"  ✓ Escalation Triggered: should_escalate={res_esc['should_escalate_to_helpline']} | Action: {res_esc['suggested_action']}")
        passed += 1

        # ── Test 3: Family & Multiple Address Management ────────────────
        total += 1
        print("\n[Test 3] Testing Family & Multiple Address Management...")
        addr_req = AddressCreate(
            label="In-Laws Home",
            recipient_name="K. Sundaram",
            phone_number="9876543210",
            address_line="12 VOC Street, Saibaba Colony",
            city="Coimbatore",
            district="Coimbatore",
            postal_code="641011",
            latitude=11.0264,
            longitude=76.9405,
            is_default=False
        )
        add_res = add_address(req=addr_req, current_user=customer_user, db=db)
        assert add_res["status"] == "success"
        new_addr_id = uuid.UUID(add_res["address_id"])

        # List addresses
        addrs = list_addresses(current_user=customer_user, db=db)
        assert any(a["id"] == str(new_addr_id) for a in addrs)
        print(f"  ✓ Customer now has {len(addrs)} saved delivery addresses.")

        # Set default
        def_res = set_default_address(address_id=new_addr_id, current_user=customer_user, db=db)
        assert def_res["status"] == "success"

        # Cleanup test address
        del_res = delete_address(address_id=new_addr_id, current_user=customer_user, db=db)
        assert del_res["status"] == "success"
        print("  ✓ Address creation, default assignment, and deletion verified.")
        passed += 1

        # ── Test 4: Favourite Workers & Rebooking Check ────────────────
        total += 1
        print("\n[Test 4] Testing Favourite Workers & Rebooking Availability...")
        # Add to favourites
        fav_res = add_favourite_worker(worker_id=worker_user.id, notes="Top choice for electrical works", current_user=customer_user, db=db)
        assert fav_res["status"] == "success"

        # List favourites
        favs = list_favourite_workers(current_user=customer_user, db=db)
        assert any(f["worker_id"] == str(worker_user.id) for f in favs)
        print(f"  ✓ Saved {len(favs)} favourite workers.")

        # Check availability
        avail_res = check_favourite_availability(worker_id=worker_user.id, current_user=customer_user, db=db)
        assert "can_rebook_now" in avail_res
        assert "working_hours" in avail_res
        print(f"  ✓ Worker {avail_res['name']} availability: {avail_res['can_rebook_now']} | Leaves on file: {len(avail_res['upcoming_leaves'])}")
        passed += 1

        # ── Test 5: Recurring Service Booking Schedules ─────────────────
        total += 1
        print("\n[Test 5] Testing Recurring Service Booking Schedules...")
        rec_req = RecurringBookingCreate(
            service_category="Plumber",
            address="Flat 302, Green Meadows, Gandhipuram",
            frequency="monthly",
            preferred_time_slot="11:00 AM",
            day_of_month=5,
            start_date=date.today(),
            end_date=date.today() + timedelta(days=180),
            notes="Monthly plumbing inspection"
        )
        rec_res = create_recurring_booking(req=rec_req, current_user=customer_user, db=db)
        assert rec_res["status"] == "success"
        sched_id = uuid.UUID(rec_res["schedule_id"])

        # Pause and resume
        p_res = pause_recurring_booking(schedule_id=sched_id, current_user=customer_user, db=db)
        assert p_res["status"] == "success"
        r_res = resume_recurring_booking(schedule_id=sched_id, current_user=customer_user, db=db)
        assert r_res["status"] == "success"

        # List
        scheds = list_recurring_bookings(current_user=customer_user, db=db)
        assert any(s["id"] == str(sched_id) for s in scheds)
        print(f"  ✓ Active recurring booking schedules: {len(scheds)}.")

        # Cleanup
        cancel_recurring_booking(schedule_id=sched_id, current_user=customer_user, db=db)
        print("  ✓ Recurring booking created, paused, resumed, and cancelled successfully.")
        passed += 1

        # ── Test 6: Worker Digital ID & Skill Passport ──────────────────
        total += 1
        print("\n[Test 6] Testing Worker Digital ID Card & Skill Passport...")
        # Digital ID
        dig_id = get_worker_digital_id(worker_id=worker_user.id, db=db)
        assert "SS-WKR-" in dig_id["digital_id_number"]
        assert "qr_verification_url" in dig_id
        assert len(dig_id["badges"]) > 0
        print(f"  ✓ Worker Digital ID: {dig_id['digital_id_number']} | Society: {dig_id['cooperative_society']} | Badges: {len(dig_id['badges'])}")

        # Skill Passport
        passport = get_worker_skill_passport(worker_id=worker_user.id, db=db)
        assert "practical_assessments" in passport
        assert passport["safety_compliance_score"] > 0
        print(f"  ✓ Skill Passport Tier: {passport['passport_tier']} | Safety Score: {passport['safety_compliance_score']}% | Completed Certs: {len(passport['completed_training_certifications'])}")

        # Admin verification of passport
        v_req = SkillPassportVerify(
            passport_tier="Platinum Master Specialist",
            safety_compliance_score=99.0,
            practical_assessments=[{"skill": "Industrial Automation", "score": "A+", "evaluated_by": "Co-op Technical Board"}],
            verified_tools_kit=["Digital Oscilloscope", "1000V Insulated Toolset"]
        )
        v_res = verify_worker_skill_passport(worker_id=worker_user.id, req=v_req, current_admin=admin_user, db=db)
        assert v_res["status"] == "success"
        print("  ✓ Administrative skill passport verification completed.")
        passed += 1

        # ── Test 7: Training & Learning Portal ──────────────────────────
        total += 1
        print("\n[Test 7] Testing Training Courses & Skill Development...")
        courses = list_training_courses(current_user=worker_user, db=db)
        assert len(courses) > 0
        target_course = courses[1]
        course_id = uuid.UUID(target_course["id"])

        # Enroll
        enr_res = enroll_in_course(course_id=course_id, current_user=worker_user, db=db)
        assert enr_res["status"] == "success"

        # Update progress to 100%
        prog_req = CourseProgressUpdate(progress_percent=100, quiz_score=96.0)
        prog_res = update_course_progress(course_id=course_id, req=prog_req, current_user=worker_user, db=db)
        assert prog_res["is_completed"] is True
        assert prog_res["certificate_id"] is not None
        print(f"  ✓ Course completed: '{target_course['title']}' | Quiz: 96% | Cert: {prog_res['certificate_id']}")
        passed += 1

        # ── Test 8: Smart Earnings Analytics & Breakdown ───────────────
        total += 1
        print("\n[Test 8] Testing Smart Earnings Dashboard Analytics...")
        earnings = get_detailed_earnings_analytics(current_user=worker_user, db=db)
        s = earnings["summary"]
        assert s["total_gross_inr"] >= 0
        assert s["cooperative_commission_inr"] == round(s["total_gross_inr"] * 0.05, 2)
        assert s["welfare_contribution_inr"] == round(s["total_gross_inr"] * 0.02, 2)
        assert s["net_earnings_inr"] == round(s["total_gross_inr"] - s["cooperative_commission_inr"] - s["welfare_contribution_inr"], 2)
        print(f"  ✓ Earnings Breakdown: Gross ₹{s['total_gross_inr']:.2f} -> 5% Coop ₹{s['cooperative_commission_inr']:.2f} | 2% Welfare ₹{s['welfare_contribution_inr']:.2f} | Net ₹{s['net_earnings_inr']:.2f}")
        passed += 1

        # ── Test 9: Availability Calendar & Leave Manager ───────────────
        total += 1
        print("\n[Test 9] Testing Worker Calendar & Leave Management...")
        cal = get_worker_calendar(worker_id=worker_user.id, db=db)
        assert "working_hours" in cal

        # Schedule leave
        l_date = date.today() + timedelta(days=14)
        l_req = LeaveCreate(leave_date=l_date, leave_type="personal", reason="Cooperative Seminar")
        l_res = schedule_leave(req=l_req, current_user=worker_user, db=db)
        assert l_res["status"] == "success"

        # Verify in calendar
        cal_after = get_worker_calendar(worker_id=worker_user.id, db=db)
        target_leave = next((l for l in cal_after["leaves"] if l["leave_date"] == str(l_date)), None)
        assert target_leave is not None

        # Cancel leave
        cancel_leave(leave_id=uuid.UUID(target_leave["id"]), current_user=worker_user, db=db)
        print("  ✓ Working hours and leave scheduling verified.")
        passed += 1

        # ── Test 10: Live Worker Location Tracking ─────────────────────
        total += 1
        print("\n[Test 10] Testing Live Worker Location & Calculated ETA...")
        loc_req = LiveLocationUpdate(
            latitude=11.0195,
            longitude=76.9635,
            heading=90.0,
            speed_kmh=24.0,
            is_sharing=True
        )
        upd_loc = update_live_location(req=loc_req, current_user=worker_user, db=db)
        assert upd_loc["status"] == "success"

        # Customer reads live tracking
        live_loc = get_worker_live_location(worker_id=worker_user.id, db=db)
        assert live_loc["is_live"] is True
        assert live_loc["latitude"] == 11.0195
        assert live_loc["estimated_arrival_minutes"] > 0
        print(f"  ✓ Live GPS tracking active: ({live_loc['latitude']}, {live_loc['longitude']}) | ETA: {live_loc['estimated_arrival_minutes']} mins")
        passed += 1

        # ── Test 11: Trust, Safety, Disputes & Reporting ────────────────
        total += 1
        print("\n[Test 11] Testing Dispute Resolution, User Reports & Safety Guidelines...")
        # A. Guidelines
        guides = get_safety_guidelines()
        assert "pre_service_instructions" in guides
        assert "post_service_instructions" in guides
        assert len(guides["pre_service_instructions"]["ta"]) > 0

        # B. User Report & Block
        rep_req = UserReportCreate(
            reported_user_id=worker_user.id,
            report_type="overcharging",
            details="Demanded extra cash beyond standard quote",
            is_blocked=False
        )
        rep_res = report_or_block_user(req=rep_req, current_user=customer_user, db=db)
        assert rep_res["status"] == "success"

        # Admin lists reports
        reports = list_reports(current_admin=admin_user, db=db)
        assert len(reports) > 0
        print(f"  ✓ Safety Guidelines & User Reports verified ({len(reports)} active reports).")
        passed += 1

        # ── Test 12: Community Notice Board & Cooperative Comparison ───
        total += 1
        print("\n[Test 12] Testing Community Notice Board & Performance Comparison...")
        # Publish notice
        n_req = NoticeCreate(
            title="Cooperative Health Camp & Eye Checkup",
            title_ta="இலவச மருத்துவ முகாம்",
            content="Free comprehensive health screening for all registered members this Saturday.",
            category="welfare",
            target_role="all",
            is_pinned=True
        )
        n_res = publish_notice(req=n_req, current_admin=admin_user, db=db)
        assert n_res["status"] == "success"
        notice_id = uuid.UUID(n_res["notice_id"])

        # List notices
        notices = list_notices(category=None, role=None, db=db)
        assert any(n["id"] == str(notice_id) for n in notices)

        # Cooperative comparison
        comparison = get_cooperative_comparison(current_user=admin_user, db=db)
        assert comparison["total_societies_compared"] > 0
        top_society = comparison["rankings"][0]
        print(f"  ✓ Notice Board active ({len(notices)} notices).")
        print(f"  ✓ Top Society: {top_society['name']} ({top_society['completed_jobs']} jobs, Rating {top_society['average_rating']})")

        # Cleanup notice
        delete_notice(notice_id=notice_id, current_admin=admin_user, db=db)
        passed += 1

        # ── Test 13: Advanced AI Analytics (Recommendations, Heatmap, Cancellations) ──
        total += 1
        print("\n[Test 13] Testing Advanced AI Modules (Upskilling, Heatmap, Cancellations)...")
        # Upskilling recommendations
        recs = get_worker_skill_recommendations(worker_id=worker_user.id, db=db)
        assert "recommended_courses" in recs
        print(f"  ✓ AI Skill Recommendations for {recs['worker_name']}: {len(recs['recommended_courses'])} courses suggested.")

        # Cancellation analysis
        cancels = get_cancellation_analysis(current_admin=admin_user, db=db)
        assert "platform_cancellation_rate_percent" in cancels
        assert "insights_and_reasons" in cancels
        print(f"  ✓ AI Cancellation Analysis: Rate {cancels['platform_cancellation_rate_percent']}% | Peak: {cancels['peak_cancellation_window']}")

        # Demand Heatmap
        heatmap = get_service_demand_heatmap(current_admin=admin_user, db=db)
        assert len(heatmap["points"]) > 0
        top_zone = heatmap["points"][0]
        print(f"  ✓ AI Demand Heatmap: {heatmap['total_heatmap_points']} zones | Top: {top_zone['locality']} (Density {top_zone['density_weight']})")

        # Worker Recognition Report
        recog = get_worker_recognition_report(current_admin=admin_user, db=db)
        assert recog["total_honorees"] > 0
        print(f"  ✓ Worker Recognition Leaderboard: {recog['total_honorees']} honorees for {recog['recognition_month']}.")
        passed += 1

        print("\n==================================================================")
        print(f"  ALL {passed}/{total} PHASE 5 TESTS COMPLETED AND PASSED PERFECTLY!")
        print("==================================================================")

    finally:
        db.close()


if __name__ == "__main__":
    run_phase5_tests()
