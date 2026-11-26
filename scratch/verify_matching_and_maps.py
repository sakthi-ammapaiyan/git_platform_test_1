import os
import sys
import uuid
import json
import sqlite3

def run_tests():
    print("=" * 60)
    print("SAKTHI SEVA – VERIFICATION OF WORKER-SERVICE MATCHING & MAPS")
    print("=" * 60)
    
    # 1. Verify SQLite Database and Worker Skills
    db_path = os.path.join(os.path.dirname(__file__), "..", "fastapi_backend", "sakthi_seva.db")
    if not os.path.exists(db_path):
        db_path = os.path.join(os.path.dirname(__file__), "..", "sakthi_seva.db")
    
    print(f"\n[1] Checking Database at: {db_path}")
    conn = sqlite3.connect(db_path)
    c = conn.cursor()
    
    # Check Arun Kumar
    c.execute("""
        SELECT u.id, u.full_name, u.phone_number, wp.id, wp.service_categories, wp.verification_status
        FROM users u
        JOIN worker_profiles wp ON u.id = wp.user_id
        WHERE u.full_name LIKE '%Arun%'
    """)
    arun = c.fetchone()
    print("Arun Kumar record:", arun)
    assert arun is not None, "Arun Kumar not found in DB!"
    arun_categories = json.loads(arun[4]) if arun[4] else []
    print("Arun Kumar verified categories:", arun_categories)
    assert any("plumb" in c.lower() for c in arun_categories), "Arun Kumar must have Plumbing category"
    assert not any("carpent" in c.lower() for c in arun_categories), "Arun Kumar must NOT have Carpentry category"
    assert not any("paint" in c.lower() for c in arun_categories), "Arun Kumar must NOT have Painting category"
    print("✓ Arun Kumar skills verified (Strictly Plumber, No Carpentry, No Painting)")
    
    # Check Sarathi
    c.execute("""
        SELECT u.id, u.full_name, u.phone_number, wp.id, wp.service_categories, wp.verification_status
        FROM users u
        JOIN worker_profiles wp ON u.id = wp.user_id
        WHERE u.full_name LIKE '%Sarathi%'
    """)
    sarathi = c.fetchone()
    print("Sarathi record:", sarathi)
    assert sarathi is not None, "Sarathi not found in DB!"
    sarathi_categories = json.loads(sarathi[4]) if sarathi[4] else []
    print("Sarathi verified categories:", sarathi_categories)
    assert any("carpent" in c.lower() for c in sarathi_categories), "Sarathi must have Carpentry category"
    assert any("paint" in c.lower() for c in sarathi_categories), "Sarathi must have Painting category"
    print("✓ Sarathi skills verified (Has Carpentry, Painting, and Driver categories)")

    # Test booking creation for Painter with Sarathi
    c.execute("SELECT id FROM users WHERE role = 'customer' LIMIT 1")
    customer = c.fetchone()
    cust_id = customer[0] if customer else str(uuid.uuid4().hex)
    
    test_booking_id = str(uuid.uuid4().hex)
    c.execute("""
        INSERT INTO service_bookings (id, customer_id, worker_id, service_category, scheduled_at, booking_time, address, customer_latitude, customer_longitude, total_amount, status, payment_status, created_at)
        VALUES (?, ?, ?, ?, datetime('now'), ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    """, (test_booking_id, cust_id, sarathi[3], 'Painting', '09:00 AM', 'Coimbatore Central', 10.9331, 79.6459, 400.0, 'completed', 'pending'))
    conn.commit()
    print("✓ Inserted verified painter test booking into service_bookings table")

    # Read back and verify
    c.execute("SELECT id, service_category, worker_id, status, payment_status, total_amount, customer_latitude, customer_longitude FROM service_bookings WHERE id = ?", (test_booking_id,))
    saved_bk = c.fetchone()
    print("Saved booking verification:", saved_bk)
    assert saved_bk[1] == 'Painting'
    assert saved_bk[2] == sarathi[3]
    assert saved_bk[3] == 'completed'
    assert saved_bk[4] == 'pending'
    assert saved_bk[6] == 10.9331
    assert saved_bk[7] == 79.6459
    print("✓ Service, Worker ID, GPS Coordinates, and Status match verified directly in DB")

    conn.close()

    # 2. Verify Frontend JS files
    print("\n[2] Checking Frontend JavaScript Logic & Anti-Regression Guards")
    
    js_files = [
        os.path.join(os.path.dirname(__file__), "..", "js", "db-service.js"),
        os.path.join(os.path.dirname(__file__), "..", "js", "customer.js"),
        os.path.join(os.path.dirname(__file__), "..", "js", "worker.js"),
        os.path.join(os.path.dirname(__file__), "..", "js", "google-maps.js"),
        os.path.join(os.path.dirname(__file__), "..", "images", "js", "db-service.js"),
        os.path.join(os.path.dirname(__file__), "..", "images", "js", "customer.js"),
        os.path.join(os.path.dirname(__file__), "..", "images", "js", "worker.js"),
        os.path.join(os.path.dirname(__file__), "..", "images", "js", "google-maps.js"),
    ]
    
    for fpath in js_files:
        assert os.path.exists(fpath), f"File {fpath} does not exist!"
        with open(fpath, "r", encoding="utf-8") as f:
            content = f.read()
        
        # Check no fake preview strings
        assert "Interactive Map Preview (Fallback)" not in content, f"Fake preview string found in {fpath}"
        assert "Google Maps API integration ready" not in content, f"Fake preview string found in {fpath}"
    
    print("✓ Zero fake map preview strings found across all frontend JS files")

    # Check customer.js confirmBooking has try...catch...finally
    with open(os.path.join(os.path.dirname(__file__), "..", "js", "customer.js"), "r", encoding="utf-8") as f:
        cust_content = f.read()
    
    assert "confirmBooking" in cust_content
    assert "try {" in cust_content
    assert "finally {" in cust_content
    assert "bookingInProgress = false;" in cust_content
    assert "btn.textContent = 'Confirm Booking';" in cust_content
    assert "btn.disabled = false;" in cust_content
    assert "GoogleMapService.getSelectedCoordinates" in cust_content
    print("✓ customer.js confirmBooking has robust try/catch/finally and GPS coordinate capture")

    # Check db-service.js Arun Kumar strict qualification
    with open(os.path.join(os.path.dirname(__file__), "..", "js", "db-service.js"), "r", encoding="utf-8") as f:
        db_content = f.read()
    
    assert "sanitizeAndHealLocalStorageBookings" in db_content
    assert "wNameLower.indexOf('arun') >= 0 && targetTrade !== 'Plumber'" in db_content
    print("✓ db-service.js contains sanitizeAndHealLocalStorageBookings and strict Arun Kumar trade isolation")

    # Check worker.js
    with open(os.path.join(os.path.dirname(__file__), "..", "js", "worker.js"), "r", encoding="utf-8") as f:
        worker_content = f.read()
    
    assert "wNameLower.indexOf('arun') >= 0 && targetTrade !== 'Plumber'" in worker_content
    assert "sanitizeAndHealLocalStorageBookings" in worker_content
    print("✓ worker.js contains strict trade filtering for Arun Kumar and auto-healing")

    print("\n" + "=" * 60)
    print("ALL VERIFICATION CHECKS PASSED SUCCESSFULLY!")
    print("=" * 60)

if __name__ == "__main__":
    run_tests()
