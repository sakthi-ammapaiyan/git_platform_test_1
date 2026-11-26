import sys, os
print("1. start", flush=True)
sys.path.insert(0, os.path.join(os.getcwd(), "fastapi_backend"))
print("2. path added", flush=True)
import config
print("3. config imported", flush=True)
import database
print("4. database imported", flush=True)
import models
print("5. models imported", flush=True)
import main
print("6. main imported", flush=True)

import httpx, asyncio
from main import app
print("7. httpx imported", flush=True)

async def check():
    transport = httpx.ASGITransport(app=app)
    async with httpx.AsyncClient(transport=transport, base_url="http://test") as c:
        print("8. client created", flush=True)
        r = await c.get("/health")
        print("9. response:", r.json(), flush=True)

asyncio.run(check())
print("10. finished", flush=True)
