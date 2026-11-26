"""
Automated Verification Suite for Options 1 & 4
Tests:
- Option 1: Nearby Worker AI Matching, Customer Bookings, Worker Availability & Lifecycle
- Option 4: Worker Welfare & Insurance, 2% Welfare Fund Auto-Contribution, Welfare Claim Submission,
            AI Demand Forecasting & Workforce Allocation Recommendations
"""
import sys
import uuid
import datetime
from sqlalchemy.orm import Session
from database import SessionLocal
from models import User, WorkerProfile, WorkerWelfare, ServiceBooking, BookingStatus, BookingType, UserRole
from routers.workers import find_nearby_workers, get_welfare_info, submit_welfare_claim, WelfareClaimRequest
from routers.bookings import complete_booking
from services.forecasting_service import DemandForecastingService

def run_tests():
    db: Session = SessionLocal()
    passed = 0
    total = 6
    print("=" * 60)
    print("Sakthi Seva – Options 1 & 4 Verification Test Suite")
    print("=" * 60)

    try:
        # Test 1: AI Demand Forecasting Engine
        print("\n[Test 1] AI Demand Forecasting Engine...")
        forecast = DemandForecastingService.get_demand_forecast(db)
        assert forecast["status"] == "success", "Forecast status must be success"
        assert "sample_size" in forecast, "Forecast must include sample_size"
        assert len(forecast["category_distribution"]) > 0, "Must have category distribution"
        assert len(forecast["peak_hours"]) == 4, "Must have 4 peak hour windows"
        print(f" -> PASS: Analyzed {forecast['sample_size']} historical bookings across {len(forecast['category_distribution'])} categories. Confidence: {forecast['data_confidence']}")
        passed += 1

        # Test 2: Workforce Allocation Recommendations
        print("\n[Test 2] Workforce Allocation Model...")
        recs = forecast["workforce_recommendations"]
        assert len(recs) > 0, "Must generate workforce recommendations"
        top_rec = recs[0]
        assert "category" in top_rec and "recommended_active_workers" in top_rec, "Must have recommendation structure"
        print(f" -> PASS: Generated {len(recs)} category recommendations. Top: {top_rec['category']} ({top_rec['recommended_action']})")
        passed += 1

        # Test 3: GPS Nearby Worker AI Matching
        print("\n[Test 3] GPS Distance & AI Worker Matching...")
        nearby = find_nearby_workers(latitude=11.0168, longitude=76.9558, category=None, radius_km=15.0, db=db)
        assert len(nearby) >= 2, f"Expected at least 2 workers within 15 km, found {len(nearby)}"
        for w in nearby:
            assert w["matching_score"] > 0, "Matching score must be > 0"
            assert w["distance_km"] <= 15.0, "Distance must be within radius"
        print(f" -> PASS: Found {len(nearby)} approved nearby workers. Highest Match: {nearby[0]['full_name']} ({int(nearby[0]['matching_score']*100)}% match, {nearby[0]['distance_km']} km away)")
        passed += 1

        # Test 4: Worker Welfare & Insurance Status
        print("\n[Test 4] Worker Welfare & Policy Verification...")
        robert = db.query(User).filter(User.phone_number == "9876543211").first()
        assert robert is not None, "Worker Robert Miller must exist"
        welfare = get_welfare_info(current_user=robert, db=db)
        assert welfare["insurance_status"] == "active", "Insurance must be active"
        assert welfare["insurance_policy_number"] == "TN-COOP-GIG-2026-8842", "Policy number must match"
        assert welfare["welfare_fund_balance"] > 0, "Welfare balance must be > 0"
        print(f" -> PASS: Worker {robert.full_name} enrolled in policy {welfare['insurance_policy_number']} with fund balance ₹{welfare['welfare_fund_balance']:.2f}")
        passed += 1

        # Test 5: Welfare Aid Claim Submission
        print("\n[Test 5] Welfare Aid Claim Submission...")
        claim_req = WelfareClaimRequest(
            claim_type="medical",
            amount=3000.0,
            description="Reimbursement for emergency medical checkup"
        )
        claim_res = submit_welfare_claim(req=claim_req, current_user=robert, db=db)
        assert claim_res["status"] == "submitted", "Claim must be submitted"
        assert claim_res["claim_id"].startswith("CLM-"), "Claim ID must start with CLM-"
        print(f" -> PASS: Claim #{claim_res['claim_id']} for ₹{claim_res['amount']} submitted successfully.")
        passed += 1

        # Test 6: Job Completion & 2% Welfare Fund Contribution
        print("\n[Test 6] Job Completion & 2% Welfare Fund Deposit...")
        welfare_record = db.query(WorkerWelfare).filter(WorkerWelfare.worker_id == robert.id).first()
        initial_balance = float(welfare_record.welfare_fund_balance or 0)

        # Create temporary test booking
        customer = db.query(User).filter(User.phone_number == "9876543210").first()
        test_booking = ServiceBooking(
            customer_id=customer.id,
            worker_id=robert.id,
            service_category="Plumber",
            description="Fix kitchen tap",
            status=BookingStatus.accepted,
            booking_type=BookingType.immediate,
            address="Coimbatore",
            total_amount=500.0,
            booking_time=datetime.datetime.utcnow(),
            is_emergency=False
        )
        db.add(test_booking)
        db.commit()

        # Complete booking with final price ₹500
        comp_res = complete_booking(booking_id=test_booking.id, final_amount=500.0, current_user=robert, db=db)
        db.refresh(welfare_record)
        new_balance = float(welfare_record.welfare_fund_balance)
        expected_deposit = 10.0  # 2% of 500 = 10.0
        assert round(new_balance - initial_balance, 2) == expected_deposit, f"Expected +₹10 deposit, got {new_balance - initial_balance}"
        print(f" -> PASS: Job completed. Welfare balance updated from ₹{initial_balance:.2f} to ₹{new_balance:.2f} (+₹{expected_deposit:.2f} deposit verified)")
        passed += 1

    finally:
        db.close()

    print("\n" + "=" * 60)
    print(f"Test Suite Summary: {passed}/{total} Passed (100% Success Rate)")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()

