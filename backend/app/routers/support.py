"""User and administrator support ticket APIs."""

from typing import Literal

from fastapi import APIRouter, Cookie, Depends, HTTPException, Query, Request
from pydantic import BaseModel, Field

from app.database import SessionLocal
from app.dependencies import require_admin
from app.models import AuditLog, Session, SupportTicket, User
from app.services.session_service import update_session_activity


router = APIRouter(tags=["Support"])


class TicketCreate(BaseModel):
    subject: str = Field(min_length=4, max_length=160)
    category: str = Field(min_length=2, max_length=50)
    message: str = Field(min_length=10, max_length=10000)


class TicketUpdate(BaseModel):
    status: Literal["open", "in_progress", "resolved"] | None = None
    priority: Literal["low", "medium", "high"] | None = None
    admin_response: str | None = Field(default=None, max_length=10000)


def current_user(session_id: str | None = Cookie(default=None)):
    if not session_id or not update_session_activity(session_id):
        raise HTTPException(status_code=401, detail="Authentication required.")

    db = SessionLocal()
    try:
        session = db.get(Session, session_id)
        if session is None or session.user_id is None:
            raise HTTPException(status_code=401, detail="Authentication required.")

        user = db.get(User, session.user_id)
        if user is None:
            raise HTTPException(status_code=401, detail="Account not found.")

        return {"id": user.id, "name": user.name, "email": user.email, "role": user.role}
    finally:
        db.close()


def ticket_data(ticket, include_owner=False, owner=None):
    data = {
        "id": ticket.id,
        "subject": ticket.subject,
        "category": ticket.category,
        "message": ticket.message,
        "status": ticket.status,
        "priority": ticket.priority,
        "admin_response": ticket.admin_response,
        "created_at": ticket.created_at.isoformat() if ticket.created_at else None,
        "updated_at": ticket.updated_at.isoformat() if ticket.updated_at else None,
    }
    if include_owner and owner:
        data["user_name"] = owner[0]
        data["user_email"] = owner[1]
    return data


@router.post("/support/tickets", status_code=201)
def create_ticket(payload: TicketCreate, user: dict = Depends(current_user)):
    db = SessionLocal()
    try:
        ticket = SupportTicket(
            user_id=user["id"],
            subject=payload.subject.strip(),
            category=payload.category.strip(),
            message=payload.message.strip(),
        )
        db.add(ticket)
        db.commit()
        db.refresh(ticket)
        return ticket_data(ticket)
    finally:
        db.close()


@router.get("/support/tickets")
def list_my_tickets(user: dict = Depends(current_user)):
    db = SessionLocal()
    try:
        tickets = (
            db.query(SupportTicket)
            .filter(SupportTicket.user_id == user["id"])
            .order_by(SupportTicket.created_at.desc())
            .all()
        )
        return {"items": [ticket_data(t) for t in tickets], "total": len(tickets)}
    finally:
        db.close()


@router.get("/support/tickets/{ticket_id}")
def get_my_ticket(ticket_id: int, user: dict = Depends(current_user)):
    db = SessionLocal()
    try:
        ticket = db.query(SupportTicket).filter(
            SupportTicket.id == ticket_id,
            SupportTicket.user_id == user["id"],
        ).first()
        if ticket is None:
            raise HTTPException(status_code=404, detail="Ticket not found.")
        return ticket_data(ticket)
    finally:
        db.close()


@router.get("/admin/support/tickets")
def admin_list_tickets(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    status: Literal["open", "in_progress", "resolved"] | None = None,
    search: str | None = Query(default=None, max_length=160),
    admin: dict = Depends(require_admin),
):
    db = SessionLocal()
    try:
        query = db.query(SupportTicket, User.name, User.email).join(
            User, SupportTicket.user_id == User.id
        )
        if status:
            query = query.filter(SupportTicket.status == status)
        if search:
            term = f"%{search.strip()}%"
            query = query.filter(
                SupportTicket.subject.ilike(term)
                | SupportTicket.message.ilike(term)
                | User.email.ilike(term)
            )
        total = query.count()
        rows = query.order_by(SupportTicket.created_at.desc()).offset(
            (page - 1) * limit
        ).limit(limit).all()
        return {
            "items": [ticket_data(ticket, True, (name, email)) for ticket, name, email in rows],
            "total": total,
            "page": page,
            "limit": limit,
        }
    finally:
        db.close()


@router.patch("/admin/support/tickets/{ticket_id}")
def admin_update_ticket(
    ticket_id: int,
    payload: TicketUpdate,
    request: Request,
    admin: dict = Depends(require_admin),
):
    changes = payload.model_dump(exclude_unset=True)
    if not changes:
        raise HTTPException(status_code=400, detail="No changes provided.")

    db = SessionLocal()
    try:
        ticket = db.get(SupportTicket, ticket_id)
        if ticket is None:
            raise HTTPException(status_code=404, detail="Ticket not found.")

        changed_fields = []
        for field, value in changes.items():
            if field == "admin_response" and value is not None:
                value = value.strip()
            if getattr(ticket, field) != value:
                setattr(ticket, field, value)
                changed_fields.append(field)

        if changed_fields:
            db.add(AuditLog(
                admin_id=admin["id"],
                admin_email=admin["email"],
                action="support.ticket_updated",
                target_type="support_ticket",
                target_id=str(ticket.id),
                request_method=request.method,
                request_path=request.url.path,
                details={
                    "changed_fields": changed_fields,
                    "status": ticket.status,
                    "priority": ticket.priority,
                    "response_changed": "admin_response" in changed_fields,
                },
            ))
            db.commit()
            db.refresh(ticket)

        return ticket_data(ticket)
    finally:
        db.close()
