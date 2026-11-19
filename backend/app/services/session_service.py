import json
from uuid import uuid4
from datetime import datetime, timezone, timedelta

from app.config import SESSION_RETENTION_HOURS
from app.services.storage_service import (
    get_session_path,
    create_session_storage,
    delete_session_storage
)


def update_session_activity(session_id):
    session_path = get_session_path(session_id)

    if session_path is None:
        return False

    session_file = session_path / "session.json"

    if not session_file.exists():
        return False

    try:
        with open(session_file, "r", encoding="utf-8") as file:
            session_data = json.load(file)

        session_data["last_active"] = datetime.now(
            timezone.utc
        ).isoformat()

        with open(session_file, "w", encoding="utf-8") as file:
            json.dump(session_data, file, indent=4)

        return True

    except (OSError, ValueError, KeyError, TypeError):
        return False


def get_or_create_session(session_id=None):
    session_path = get_session_path(session_id)

    if session_path is not None:
        session_file = session_path / "session.json"

        if session_file.exists():
            try:
                with open(session_file, "r", encoding="utf-8") as file:
                    session_data = json.load(file)

                last_active = datetime.fromisoformat(
                    session_data["last_active"]
                )

                expiry_time = datetime.now(timezone.utc) - timedelta(
                    hours=SESSION_RETENTION_HOURS
                )

                if last_active >= expiry_time:
                    update_session_activity(session_id)
                    return session_id, False

                delete_session_storage(session_id)

            except (OSError, ValueError, KeyError, TypeError):
                delete_session_storage(session_id)

    new_session_id = str(uuid4())

    create_session_storage(new_session_id)

    return new_session_id, True