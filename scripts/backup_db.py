"""
Sakthi Seva – Database Backup & Archival Utility (Phase 3)
Supports automated backups for PostgreSQL (via pg_dump) and SQLite fallback,
with timestamped archiving and automatic retention pruning (retaining last 30 backups).
"""
import os
import sys
import shutil
import subprocess
from datetime import datetime

BACKUP_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "backups")
os.makedirs(BACKUP_DIR, exist_ok=True)

def backup_database():
    timestamp = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    db_url = os.getenv("DATABASE_URL", "sqlite:///./sakthi_seva.db")

    print(f"[{datetime.utcnow().isoformat()}] Starting database backup...")

    if "sqlite" in db_url:
        sqlite_file = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "fastapi_backend", "sakthi_seva.db")
        if not os.path.exists(sqlite_file):
            sqlite_file = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "sakthi_seva.db")

        if os.path.exists(sqlite_file):
            dest = os.path.join(BACKUP_DIR, f"sakthi_seva_sqlite_{timestamp}.db")
            shutil.copy2(sqlite_file, dest)
            print(f"[Backup Success] SQLite database backed up to: {dest}")
        else:
            print(f"[Backup Warning] SQLite file not found at: {sqlite_file}")

    elif "postgresql" in db_url:
        dump_file = os.path.join(BACKUP_DIR, f"sakthi_seva_pg_{timestamp}.sql.gz")
        cmd = f"pg_dump {db_url} | gzip > {dump_file}"
        try:
            subprocess.run(cmd, shell=True, check=True)
            print(f"[Backup Success] PostgreSQL database backed up to: {dump_file}")
        except Exception as e:
            print(f"[Backup Error] pg_dump failed: {e}")

    # Prune old backups (keep latest 30)
    backups = sorted(
        [os.path.join(BACKUP_DIR, f) for f in os.listdir(BACKUP_DIR)],
        key=os.path.getmtime
    )
    if len(backups) > 30:
        for old in backups[:-30]:
            try:
                os.remove(old)
                print(f"[Backup Pruned] Removed old backup: {old}")
            except Exception:
                pass

if __name__ == "__main__":
    backup_database()
