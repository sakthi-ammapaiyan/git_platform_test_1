import sys
import os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), "..", "fastapi_backend"))

import sqlite3
import uuid
import json
import datetime
from security import hash_password

def seed():
    db_path = os.path.join(os.path.dirname(__file__), "..", "fastapi_backend", "sakthi_seva.db")
    conn = sqlite3.connect(db_path)
    c = conn.cursor()
    now = datetime.datetime.now(datetime.timezone.utc).isoformat()
    hashed_pwd = hash_password("123456")

    # 1. Arun Kumar - Plumber
    c.execute("SELECT id FROM users WHERE phone_number = '9876543222' OR full_name LIKE '%Arun Kumar%'")
    row = c.fetchone()
    if not row:
        arun_user_id = uuid.uuid4().hex
        arun_fb_uid = f"fb_arun_{arun_user_id[:8]}"
        c.execute("""
            INSERT INTO users (id, firebase_uid, phone_number, full_name, email, role, is_active, is_verified, password_hash, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (arun_user_id, arun_fb_uid, '9876543222', 'Arun Kumar', 'arun.plumber@sakthiseva.org', 'worker', 1, 1, hashed_pwd, now, now))
        
        arun_worker_id = uuid.uuid4().hex
        c.execute("""
            INSERT INTO worker_profiles (id, user_id, service_categories, skills_description, experience_years, service_area, verification_status, is_available, latitude, longitude, average_rating, total_jobs_completed, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (arun_worker_id, arun_user_id, json.dumps(["Plumber", "Plumbing", "Sanitary fittings"]), "Certified Master Plumber with pipe leak & tap fixing expertise", 6, "Chembur", "approved", 1, 10.9331, 79.6459, 4.8, 12, now))
        print(f"Created Arun Kumar user ({arun_user_id}) and worker profile ({arun_worker_id})")
    else:
        arun_user_id = row[0]
        c.execute("SELECT id FROM worker_profiles WHERE user_id = ?", (arun_user_id,))
        wp = c.fetchone()
        if not wp:
            arun_worker_id = uuid.uuid4().hex
            c.execute("""
                INSERT INTO worker_profiles (id, user_id, service_categories, skills_description, experience_years, service_area, verification_status, is_available, latitude, longitude, average_rating, total_jobs_completed, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (arun_worker_id, arun_user_id, json.dumps(["Plumber", "Plumbing", "Sanitary fittings"]), "Certified Master Plumber with pipe leak & tap fixing expertise", 6, "Chembur", "approved", 1, 10.9331, 79.6459, 4.8, 12, now))
            print(f"Added worker profile for Arun Kumar ({arun_worker_id})")
        else:
            c.execute("UPDATE worker_profiles SET service_categories = ? WHERE id = ?", (json.dumps(["Plumber", "Plumbing", "Sanitary fittings"]), wp[0]))
            print(f"Updated Arun Kumar categories to Plumber strictly")

    # 2. Sarathi - Carpenter & Painter & Driver
    c.execute("SELECT id FROM users WHERE phone_number = '9876543215' OR full_name LIKE '%Sarathi%'")
    row = c.fetchone()
    if not row:
        sarathi_user_id = uuid.uuid4().hex
        sarathi_fb_uid = f"fb_sarathi_{sarathi_user_id[:8]}"
        c.execute("""
            INSERT INTO users (id, firebase_uid, phone_number, full_name, email, role, is_active, is_verified, password_hash, created_at, updated_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (sarathi_user_id, sarathi_fb_uid, '9876543215', 'Sarathi', 'sarathi.services@sakthiseva.org', 'worker', 1, 1, hashed_pwd, now, now))
        
        sarathi_worker_id = uuid.uuid4().hex
        c.execute("""
            INSERT INTO worker_profiles (id, user_id, service_categories, skills_description, experience_years, service_area, verification_status, is_available, latitude, longitude, average_rating, total_jobs_completed, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (sarathi_worker_id, sarathi_user_id, json.dumps(["Carpenter", "Carpentry", "Painter", "Painting", "Driver"]), "Expert carpenter, woodworker and professional painter with 8+ years experience", 8, "Andheri West", "approved", 1, 10.9331, 79.6459, 4.9, 34, now))
        print(f"Created Sarathi user ({sarathi_user_id}) and worker profile ({sarathi_worker_id})")
    else:
        sarathi_user_id = row[0]
        c.execute("SELECT id FROM worker_profiles WHERE user_id = ?", (sarathi_user_id,))
        wp = c.fetchone()
        if not wp:
            sarathi_worker_id = uuid.uuid4().hex
            c.execute("""
                INSERT INTO worker_profiles (id, user_id, service_categories, skills_description, experience_years, service_area, verification_status, is_available, latitude, longitude, average_rating, total_jobs_completed, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (sarathi_worker_id, sarathi_user_id, json.dumps(["Carpenter", "Carpentry", "Painter", "Painting", "Driver"]), "Expert carpenter, woodworker and professional painter with 8+ years experience", 8, "Andheri West", "approved", 1, 10.9331, 79.6459, 4.9, 34, now))
            print(f"Added worker profile for Sarathi ({sarathi_worker_id})")
        else:
            c.execute("UPDATE worker_profiles SET service_categories = ? WHERE id = ?", (json.dumps(["Carpenter", "Carpentry", "Painter", "Painting", "Driver"]), wp[0]))
            print(f"Updated Sarathi categories to Carpenter, Painter, Driver")

    conn.commit()
    conn.close()
    print("Database seeding completed.")

if __name__ == "__main__":
    seed()
