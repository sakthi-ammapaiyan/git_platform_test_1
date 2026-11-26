import sqlite3

conn = sqlite3.connect('fastapi_backend/sakthi_seva.db')
c = conn.cursor()
cols = [r[1] for r in c.execute("PRAGMA table_info(service_bookings)").fetchall()]
print("service_bookings columns:", cols)
conn.close()
