import os
import sys

# Ensure pure-python fallback for SQLAlchemy on serverless
os.environ["DISABLE_SQLALCHEMY_CEXT"] = "1"

# Add directories to sys.path
root_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
backend_dir = os.path.join(root_dir, "fastapi_backend")
if root_dir not in sys.path:
    sys.path.insert(0, root_dir)
if backend_dir not in sys.path:
    sys.path.insert(0, backend_dir)

from fastapi_backend.main import app
