import sqlite3

conn = sqlite3.connect('fastapi_backend/sakthi_seva.db')
c = conn.cursor()
cols = [r[1] for r in c.execute("PRAGMA table_info(users)").fetchall()]
print("users columns:", cols)
conn.close()
