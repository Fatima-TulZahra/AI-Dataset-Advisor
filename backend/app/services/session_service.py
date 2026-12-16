"""PostgreSQL-based session management service."""

from datetime import datetime, timezone, timedelta
from uuid import uuid4

from app.config import SESSION_RETENTION_HOURS
from app.database import SessionLocal
from app.models import Session
from app.services.storage_service import (
    get_session_path,
    create_session_storage,
    delete_session_storage
)

def ensure_utc(value):
    """Ensure datetime is timezone-aware."""
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)

    return value.astimezone(timezone.utc)


def update_session_activity(session_id):
    """Update activity and expiry of an existing session."""

    db = SessionLocal()

    try:
        session = db.get(Session, session_id)

        if session is None:
            return False

        now = datetime.now(timezone.utc)

        if ensure_utc(session.expires_at) <= now:
            db.delete(session)
            db.commit()
            #delete_session_storage(session_id)
            return False

        session.last_active = now
        session.expires_at = now + timedelta(
            hours=SESSION_RETENTION_HOURS
        )

        db.commit()

        # Keep the existing local session file temporarily
        # for compatibility with the current authentication router.
        session_path = get_session_path(session_id)

        if session_path is not None:
            session_file = session_path / "session.json"

            if session_file.exists():
                import json

                with open(session_file, "r", encoding="utf-8") as file:
                    session_data = json.load(file)

                session_data["last_active"] = now.isoformat()

                with open(session_file, "w", encoding="utf-8") as file:
                    json.dump(session_data, file, indent=4)

        return True

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()


def get_or_create_session(session_id=None):
    """Reuse an active session or create a new one."""

    db = SessionLocal()

    try:
        if session_id:
            session = db.get(Session, session_id)

            if session is not None:
                now = datetime.now(timezone.utc)

                if ensure_utc(session.expires_at) > now:
                    session.last_active = now
                    session.expires_at = now + timedelta(
                        hours=SESSION_RETENTION_HOURS
                    )

                    db.commit()
                    return session.id, False

                db.delete(session)
                db.commit()

                delete_session_storage(session_id)

        new_session_id = str(uuid4())

        now = datetime.now(timezone.utc)

        new_session = Session(
            id=new_session_id,
            user_id=None,
            created_at=now,
            last_active=now,
            expires_at=now + timedelta(
                hours=SESSION_RETENTION_HOURS
            )
        )

        db.add(new_session)
        db.commit()

        try:
            create_session_storage(new_session_id)
        except Exception:
            db.delete(new_session)
            db.commit()
            raise

        return new_session_id, True

    except Exception:
        db.rollback()
        raise

    finally:
        db.close()

# import json
# from uuid import uuid4
# from datetime import datetime, timezone, timedelta

# from app.config import SESSION_RETENTION_HOURS
# from app.services.storage_service import (
#     get_session_path,
#     create_session_storage,
#     delete_session_storage
# )


# def update_session_activity(session_id):
#     session_path = get_session_path(session_id)

#     if session_path is None:
#         return False

#     session_file = session_path / "session.json"

#     if not session_file.exists():
#         return False

#     try:
#         with open(session_file, "r", encoding="utf-8") as file:
#             session_data = json.load(file)

#         session_data["last_active"] = datetime.now(
#             timezone.utc
#         ).isoformat()

#         with open(session_file, "w", encoding="utf-8") as file:
#             json.dump(session_data, file, indent=4)

#         return True

#     except (OSError, ValueError, KeyError, TypeError):
#         return False


# def get_or_create_session(session_id=None):
#     session_path = get_session_path(session_id)

#     if session_path is not None:
#         session_file = session_path / "session.json"

#         if session_file.exists():
#             try:
#                 with open(session_file, "r", encoding="utf-8") as file:
#                     session_data = json.load(file)

#                 last_active = datetime.fromisoformat(
#                     session_data["last_active"]
#                 )

#                 expiry_time = datetime.now(timezone.utc) - timedelta(
#                     hours=SESSION_RETENTION_HOURS
#                 )

#                 if last_active >= expiry_time:
#                     update_session_activity(session_id)
#                     return session_id, False

#                 delete_session_storage(session_id)

#             except (OSError, ValueError, KeyError, TypeError):
#                 delete_session_storage(session_id)

#     new_session_id = str(uuid4())

#     create_session_storage(new_session_id)

#     return new_session_id, True

