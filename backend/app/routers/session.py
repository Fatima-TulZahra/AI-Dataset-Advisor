"""Session management API routes."""

import os

from fastapi import APIRouter, Cookie, Response

from app.config import SESSION_RETENTION_HOURS
from app.database import SessionLocal
from app.models import Session
from app.services.session_service import get_or_create_session
from app.services.storage_service import delete_session_storage


router = APIRouter()

SESSION_COOKIE_NAME = "session_id"

COOKIE_SECURE = os.getenv("ENVIRONMENT") == "production"


@router.get("/session")
def create_or_confirm_session(
    response: Response,
    session_id: str = Cookie(default=None)
):
    current_session, created = get_or_create_session(session_id)

    response.set_cookie(
        key=SESSION_COOKIE_NAME,
        value=current_session,
        max_age=SESSION_RETENTION_HOURS * 60 * 60,
        httponly=True,
        samesite="lax",
        secure=COOKIE_SECURE,
        path="/api"
    )

    return {"session_id_created": created}


@router.delete("/session")
def delete_my_session(
    response: Response,
    session_id: str = Cookie(default=None)
):
    deleted = False

    if session_id:
        db = SessionLocal()

        try:
            session = db.get(Session, session_id)

            if session is not None:
                db.delete(session)
                db.commit()
                deleted = True

        except Exception:
            db.rollback()
            raise

        finally:
            db.close()

        # Preserve existing local dataset storage behavior.
        delete_session_storage(session_id)

    response.delete_cookie(
        key=SESSION_COOKIE_NAME,
        path="/api"
    )

    return {"deleted": True}

# import os

# from fastapi import APIRouter, Cookie, Response

# from app.config import SESSION_RETENTION_HOURS
# from app.services.session_service import (
#     get_or_create_session
# )
# from app.services.storage_service import delete_session_storage


# router = APIRouter()

# SESSION_COOKIE_NAME = "session_id"

# COOKIE_SECURE = os.getenv("ENVIRONMENT") == "production"


# @router.get("/session")
# def create_or_confirm_session(
#     response: Response,
#     session_id: str = Cookie(default=None)
# ):
#     current_session, created = get_or_create_session(session_id)

#     response.set_cookie(
#         key=SESSION_COOKIE_NAME,
#         value=current_session,
#         max_age=SESSION_RETENTION_HOURS * 60 * 60,
#         httponly=True,
#         samesite="lax",
#         secure=COOKIE_SECURE,
#         path="/api"
#     )

#     return {"session_id_created": created}


# @router.delete("/session")
# def delete_my_session(
#     response: Response,
#     session_id: str = Cookie(default=None)
# ):
#     deleted = delete_session_storage(session_id)

#     response.delete_cookie(
#         key=SESSION_COOKIE_NAME,
#         path="/api"
#     )

#     return {"deleted": True}