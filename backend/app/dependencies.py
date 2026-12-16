import os

from fastapi import Cookie, HTTPException, Response, Request

from app.config import SESSION_RETENTION_HOURS
from app.services.session_service import update_session_activity

from app.database import SessionLocal
from app.models import Session, User, AuditLog


SESSION_COOKIE_NAME = "session_id"

COOKIE_SECURE = os.getenv("ENVIRONMENT") == "production"


def get_current_session(
    response: Response,
    session_id: str | None = Cookie(default=None)
):
    if session_id is None:
        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    updated = update_session_activity(session_id)

    if not updated:
        raise HTTPException(
            status_code=404,
            detail="Session not found"
        )

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=session_id,
        max_age=SESSION_RETENTION_HOURS * 60 * 60,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        path="/api"
    )

    return session_id

def require_admin(
    request: Request,
    session_id: str | None = Cookie(default=None)
):
    """Allow access only to authenticated administrator accounts."""

    if not session_id or not update_session_activity(session_id):
        raise HTTPException(
            status_code=401,
            detail="Authentication required."
        )

    db = SessionLocal()

    try:
        session = db.get(Session, session_id)

        if session is None or session.user_id is None:
            raise HTTPException(
                status_code=401,
                detail="Authentication required."
            )

        user = db.get(User, session.user_id)

        if user is None:
            raise HTTPException(
                status_code=401,
                detail="Account not found."
            )

        if user.role != "admin":
            raise HTTPException(
                status_code=403,
                detail="Administrator access required."
            )

        db.add(AuditLog(
            admin_id=user.id,
            admin_email=user.email,
            action="admin.api_access",
            request_method=request.method,
            request_path=request.url.path,
            details={}
        ))
        db.commit()

        return {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }

    finally:
        db.close()
