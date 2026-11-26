import sqlite3
import json

conn = sqlite3.connect('fastapi_backend/sakthi_seva.db')
c = conn.cursor()
c.execute("SELECT u.full_name, wp.id, wp.service_categories, wp.skills_description, wp.verification_status FROM users u JOIN worker_profiles wp ON u.id = wp.user_id")
rows = c.fetchall()
for r in rows:
    print(f"Worker: {r[0]}, ID: {r[1]}, Categories: {r[2]}, Skills: {r[3]}, Status: {r[4]}")
conn.close()
