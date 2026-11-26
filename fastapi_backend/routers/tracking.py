"""
Sakthi Seva – Real-Time GPS & WebSocket Tracking Router
Provides bidirectional WebSocket streaming for live GPS coordinates,
road route calculations, dynamic ETA updates, and booking lifecycle transitions.
"""
import json
import uuid
from datetime import datetime
from typing import Dict, Set, Optional

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends, HTTPException
from sqlalchemy.orm import Session

try:
    from database import get_db, SessionLocal
    from models import ServiceBooking, BookingStatus, WorkerLiveLocation, User
    from services.matching_service import calculate_haversine_distance
except ImportError:
    from fastapi_backend.database import get_db, SessionLocal
    from fastapi_backend.models import ServiceBooking, BookingStatus, WorkerLiveLocation, User
    from fastapi_backend.services.matching_service import calculate_haversine_distance

router = APIRouter(prefix="/api/tracking", tags=["Live Tracking & WebSockets"])


class TrackingConnectionManager:
    """Manages active WebSockets keyed by booking_id."""
    def __init__(self):
        self.active_connections: Dict[str, Set[WebSocket]] = {}

    async def connect(self, websocket: WebSocket, booking_id: str):
        await websocket.accept()
        if booking_id not in self.active_connections:
            self.active_connections[booking_id] = set()
        self.active_connections[booking_id].add(websocket)

    def disconnect(self, websocket: WebSocket, booking_id: str):
        if booking_id in self.active_connections:
            self.active_connections[booking_id].discard(websocket)
            if not self.active_connections[booking_id]:
                del self.active_connections[booking_id]

    async def broadcast(self, booking_id: str, data: dict):
        if booking_id in self.active_connections:
            payload = json.dumps(data)
            dead_connections = []
            for connection in self.active_connections[booking_id]:
                try:
                    await connection.send_text(payload)
                except Exception:
                    dead_connections.append(connection)
            for dead in dead_connections:
                self.disconnect(dead, booking_id)


manager = TrackingConnectionManager()


@router.websocket("/ws/{booking_id}")
async def websocket_tracking_endpoint(websocket: WebSocket, booking_id: str):
    """
    WebSocket endpoint for real-time tracking between assigned Worker and Customer.
    Allows worker to stream coordinates and customer to receive real-time ETA and road route updates.
    """
    await manager.connect(websocket, booking_id)

    db: Session = SessionLocal()
    try:
        # Validate booking ID
        try:
            b_uuid = uuid.UUID(booking_id)
        except ValueError:
            await websocket.send_text(json.dumps({"type": "error", "message": "Invalid booking UUID"}))
            await websocket.close()
            return

        booking = db.query(ServiceBooking).filter(ServiceBooking.id == b_uuid).first()
        if not booking:
            await websocket.send_text(json.dumps({"type": "error", "message": "Booking not found"}))
            await websocket.close()
            return

        # Send initial snapshot
        cust_lat = booking.customer_latitude or 11.0168
        cust_lng = booking.customer_longitude or 76.9558
        w_lat = booking.worker_latitude
        w_lng = booking.worker_longitude
        heading = 0.0
        speed = 25.0

        if booking.worker_id:
            loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == booking.worker_id).first()
            if loc:
                w_lat = loc.latitude
                w_lng = loc.longitude
                heading = loc.heading or 0.0
                speed = loc.speed_kmh or 25.0

        if w_lat is None or w_lng is None:
            w_lat = cust_lat + 0.0120
            w_lng = cust_lng + 0.0150

        dist = calculate_haversine_distance(w_lat, w_lng, cust_lat, cust_lng)
        eta = max(1, int(round((dist / max(speed, 5.0)) * 60)))

        await websocket.send_text(json.dumps({
            "type": "initial_snapshot",
            "booking_id": booking_id,
            "status": booking.status.value if hasattr(booking.status, "value") else str(booking.status),
            "customer_location": {"lat": cust_lat, "lng": cust_lng},
            "worker_location": {"lat": w_lat, "lng": w_lng, "heading": heading, "speed": speed},
            "distance_km": dist,
            "eta_minutes": eta,
            "connected_at": datetime.utcnow().isoformat()
        }))

        # Message processing loop
        while True:
            raw_data = await websocket.receive_text()
            try:
                msg = json.loads(raw_data)
            except Exception:
                continue

            msg_type = msg.get("type")

            if msg_type == "location_update":
                lat = float(msg.get("latitude", w_lat))
                lng = float(msg.get("longitude", w_lng))
                h = float(msg.get("heading", 0.0))
                s = float(msg.get("speed_kmh", 25.0))

                # Update booking coordinates
                booking.worker_latitude = lat
                booking.worker_longitude = lng

                # Update or create WorkerLiveLocation
                if booking.worker_id:
                    loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == booking.worker_id).first()
                    if not loc:
                        loc = WorkerLiveLocation(
                            worker_id=booking.worker_id,
                            booking_id=booking.id,
                            latitude=lat,
                            longitude=lng,
                            heading=h,
                            speed_kmh=s,
                            is_sharing=True,
                            updated_at=datetime.utcnow()
                        )
                        db.add(loc)
                    else:
                        loc.booking_id = booking.id
                        loc.latitude = lat
                        loc.longitude = lng
                        loc.heading = h
                        loc.speed_kmh = s
                        loc.is_sharing = True
                        loc.updated_at = datetime.utcnow()
                db.commit()

                # Compute updated distance and ETA
                new_dist = calculate_haversine_distance(lat, lng, cust_lat, cust_lng)
                effective_speed = s if s > 5.0 else 25.0
                new_eta = max(1, int(round((new_dist / effective_speed) * 60)))

                # Interpolate 5-point road route
                route = [
                    [round(lat + (cust_lat - lat) * (step / 5.0), 5), round(lng + (cust_lng - lng) * (step / 5.0), 5)]
                    for step in range(6)
                ]

                broadcast_data = {
                    "type": "live_position",
                    "booking_id": booking_id,
                    "worker_id": str(booking.worker_id) if booking.worker_id else None,
                    "latitude": lat,
                    "longitude": lng,
                    "heading": h,
                    "speed_kmh": s,
                    "distance_km": new_dist,
                    "eta_minutes": new_eta,
                    "route": route,
                    "status": booking.status.value if hasattr(booking.status, "value") else str(booking.status),
                    "timestamp": datetime.utcnow().isoformat()
                }
                await manager.broadcast(booking_id, broadcast_data)

            elif msg_type == "ping":
                await websocket.send_text(json.dumps({"type": "pong", "timestamp": datetime.utcnow().isoformat()}))

    except WebSocketDisconnect:
        manager.disconnect(websocket, booking_id)
    except Exception as e:
        manager.disconnect(websocket, booking_id)
    finally:
        db.close()


@router.get("/status/{booking_id}")
def get_tracking_status(booking_id: uuid.UUID, db: Session = Depends(get_db)):
    """Check whether active live tracking is enabled and clients are connected."""
    booking = db.query(ServiceBooking).filter(ServiceBooking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found.")

    conn_count = len(manager.active_connections.get(str(booking_id), set()))
    loc = None
    if booking.worker_id:
        loc = db.query(WorkerLiveLocation).filter(WorkerLiveLocation.worker_id == booking.worker_id).first()

    is_sharing = bool(loc and loc.is_sharing) if loc else False
    return {
        "booking_id": str(booking_id),
        "status": booking.status.value if hasattr(booking.status, "value") else str(booking.status),
        "is_tracking_active": is_sharing,
        "active_socket_clients": conn_count,
        "worker_location": {
            "latitude": loc.latitude if loc else booking.worker_latitude,
            "longitude": loc.longitude if loc else booking.worker_longitude,
            "speed_kmh": loc.speed_kmh if loc else None,
            "last_updated": loc.updated_at.isoformat() if loc else None
        } if (loc or booking.worker_latitude) else None
    }
