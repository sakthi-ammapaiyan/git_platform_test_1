"""
Helpline Router – Support ticket management for customer complaints.
"""
import uuid
from datetime import datetime
from fastapi import APIRouter, Depends, HTTPException, status, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session
from typing import Optional

try:
    from database import get_db
    from models import SupportTicket, TicketStatus, TicketPriority, User, UserRole, NotificationType
    from auth_middleware import get_current_user, require_roles
    from services.notification_service import create_notification, notify_users_by_role
except ImportError:
    from fastapi_backend.database import get_db
    from fastapi_backend.models import SupportTicket, TicketStatus, TicketPriority, User, UserRole, NotificationType
    from fastapi_backend.auth_middleware import get_current_user, require_roles
    from fastapi_backend.services.notification_service import create_notification, notify_users_by_role

router = APIRouter(prefix="/api/helpline", tags=["Helpline & Support"])


class TicketCreate(BaseModel):
    subject: str = Field(..., min_length=3, max_length=255)
    description: str = Field(..., min_length=10)
    booking_id: Optional[uuid.UUID] = None
    priority: str = "medium"


class TicketUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_agent_id: Optional[uuid.UUID] = None
    resolution_notes: Optional[str] = None


@router.post("", status_code=status.HTTP_201_CREATED)
def create_ticket(
    req: TicketCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new support ticket."""
    ticket = SupportTicket(
        customer_id=current_user.id,
        subject=req.subject,
        description=req.description,
        booking_id=req.booking_id,
        priority=req.priority,
    )
    db.add(ticket)
    db.commit()
    db.refresh(ticket)

    # Notify Helpline and Admin staff of new support request / complaint
    try:
        notify_users_by_role(
            db=db,
            role=UserRole.helpline,
            event_key="new_support_request",
            context={
                "ticket_id": str(ticket.id)[:8],
                "subject": ticket.subject,
                "priority": ticket.priority if isinstance(ticket.priority, str) else ticket.priority.value
            },
            notif_type=NotificationType.system
        )
        notify_users_by_role(
            db=db,
            role=UserRole.admin,
            event_key="customer_complaint",
            context={
                "ticket_id": str(ticket.id)[:8],
                "customer_name": current_user.full_name,
                "subject": ticket.subject
            },
            notif_type=NotificationType.system
        )
    except Exception as e:
        print(f"[Helpline Notification Warning] {e}")

    return {
        "id": str(ticket.id),
        "message": "Support ticket created successfully. Our team will review it shortly.",
    }


@router.get("")
def list_tickets(
    status_filter: Optional[str] = Query(None),
    priority_filter: Optional[str] = Query(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List tickets. Customers see their own. Helpline/Admin see all."""
    query = db.query(SupportTicket)

    if current_user.role in [UserRole.customer, UserRole.worker]:
        query = query.filter(SupportTicket.customer_id == current_user.id)

    if status_filter:
        query = query.filter(SupportTicket.status == status_filter)
    if priority_filter:
        query = query.filter(SupportTicket.priority == priority_filter)

    tickets = query.order_by(SupportTicket.created_at.desc()).all()
    return [
        {
            "id": str(t.id),
            "subject": t.subject,
            "description": t.description,
            "status": t.status.value if hasattr(t.status, 'value') else t.status,
            "priority": t.priority.value if hasattr(t.priority, 'value') else t.priority,
            "customer_name": t.customer.full_name if t.customer else None,
            "customer_phone": t.customer.phone_number if t.customer else None,
            "assigned_agent": t.agent.full_name if t.agent else "Unassigned",
            "booking_id": str(t.booking_id) if t.booking_id else None,
            "resolution_notes": t.resolution_notes,
            "created_at": t.created_at,
            "resolved_at": t.resolved_at,
        }
        for t in tickets
    ]


@router.get("/{ticket_id}")
def get_ticket(
    ticket_id: uuid.UUID,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get details of a specific ticket."""
    ticket = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found.")
    if current_user.role in [UserRole.customer, UserRole.worker]:
        if str(ticket.customer_id) != str(current_user.id):
            raise HTTPException(status_code=403, detail="Access denied.")
    return {
        "id": str(ticket.id),
        "subject": ticket.subject,
        "description": ticket.description,
        "status": ticket.status.value if hasattr(ticket.status, 'value') else ticket.status,
        "priority": ticket.priority.value if hasattr(ticket.priority, 'value') else ticket.priority,
        "customer_id": str(ticket.customer_id),
        "assigned_agent_id": str(ticket.assigned_agent_id) if ticket.assigned_agent_id else None,
        "booking_id": str(ticket.booking_id) if ticket.booking_id else None,
        "resolution_notes": ticket.resolution_notes,
        "created_at": ticket.created_at,
        "resolved_at": ticket.resolved_at,
    }


@router.put("/{ticket_id}")
def update_ticket(
    ticket_id: uuid.UUID,
    req: TicketUpdate,
    current_user: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db),
):
    """Update ticket status, priority, or assignment (Helpline/Admin only)."""
    ticket = db.query(SupportTicket).filter(SupportTicket.id == ticket_id).first()
    if not ticket:
        raise HTTPException(status_code=404, detail="Ticket not found.")

    if req.status:
        ticket.status = req.status
        if req.status in ["resolved", "closed"]:
            ticket.resolved_at = datetime.utcnow()
    if req.priority:
        ticket.priority = req.priority
    if req.assigned_agent_id:
        ticket.assigned_agent_id = req.assigned_agent_id
    if req.resolution_notes:
        ticket.resolution_notes = req.resolution_notes

    db.commit()

    # Dispatch response notification to customer
    try:
        from services.notification_service import create_notification
        from models import NotificationType
        note = req.resolution_notes or f"Ticket status updated to '{ticket.status}'."
        create_notification(
            db=db,
            user_id=ticket.customer_id,
            event_key="helpline_response",
            context={"ticket_id": str(ticket.id)[:8], "subject": ticket.subject, "message": note},
            notif_type=NotificationType.system
        )
    except Exception:
        pass

    return {"message": "Ticket updated successfully.", "status": ticket.status}


@router.get("/stats/summary")
def get_ticket_stats(
    current_user: User = Depends(require_roles([UserRole.admin, UserRole.helpline])),
    db: Session = Depends(get_db),
):
    """Get ticket statistics for helpline dashboard."""
    total = db.query(SupportTicket).count()
    open_tickets = db.query(SupportTicket).filter(SupportTicket.status == "open").count()
    in_progress = db.query(SupportTicket).filter(SupportTicket.status == "in_progress").count()
    resolved = db.query(SupportTicket).filter(SupportTicket.status == "resolved").count()
    critical = db.query(SupportTicket).filter(SupportTicket.priority == "critical", SupportTicket.status != "closed").count()

    return {
        "total": total,
        "open": open_tickets,
        "in_progress": in_progress,
        "resolved": resolved,
        "critical_open": critical,
    }

