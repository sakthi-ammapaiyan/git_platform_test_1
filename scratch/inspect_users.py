import sqlite3

conn = sqlite3.connect('fastapi_backend/sakthi_seva.db')
c = conn.cursor()
c.execute("SELECT id, full_name, phone_number, role, is_active FROM users")
users = c.fetchall()
print("All users:")
for u in users:
    print(" ", u)
conn.close()
