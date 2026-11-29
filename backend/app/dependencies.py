import os

from fastapi import Cookie, HTTPException, Response

from app.config import SESSION_RETENTION_HOURS
from app.services.session_service import update_session_activity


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