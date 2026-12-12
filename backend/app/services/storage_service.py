import json
import shutil
from pathlib import Path
from datetime import datetime, timezone, timedelta
from uuid import UUID

from app.config import STORAGE_DIR, SESSION_RETENTION_HOURS


def validate_id(value):
    try:
        return str(UUID(value))
    except (ValueError, TypeError, AttributeError):
        return None


def get_session_path(session_id):
    session_id = validate_id(session_id)

    if session_id is None:
        return None

    return STORAGE_DIR / session_id


def create_session_storage(session_id):
    session_path = get_session_path(session_id)

    if session_path is None:
        raise ValueError("Invalid session ID")

    session_path.mkdir(parents=True, exist_ok=True)

    session_file = session_path / "session.json"

    session_data = {
        "created_at": datetime.now(timezone.utc).isoformat(),
        "last_active": datetime.now(timezone.utc).isoformat()
    }

    with open(session_file, "w", encoding="utf-8") as file:
        json.dump(session_data, file, indent=4)

    return session_path


def get_dataset_path(session_id, dataset_id):
    session_path = get_session_path(session_id)
    dataset_id = validate_id(dataset_id)

    if session_path is None or dataset_id is None:
        return None

    dataset_path = session_path / dataset_id

    if not dataset_path.is_dir():
        return None

    return dataset_path


def create_dataset_storage(session_id, dataset_id):
    session_path = get_session_path(session_id)
    dataset_id = validate_id(dataset_id)

    if session_path is None or dataset_id is None:
        raise ValueError("Invalid session or dataset ID")

    dataset_path = session_path / dataset_id
    dataset_path.mkdir(parents=True, exist_ok=True)

    return dataset_path


def delete_dataset_storage(session_id, dataset_id):
    dataset_path = get_dataset_path(session_id, dataset_id)

    if dataset_path is None:
        return False

    shutil.rmtree(dataset_path)
    return True


def delete_session_storage(session_id):
    session_path = get_session_path(session_id)

    if session_path is None or not session_path.is_dir():
        return False

    shutil.rmtree(session_path)
    return True


def cleanup_expired_sessions():
    STORAGE_DIR.mkdir(parents=True, exist_ok=True)

    current_time = datetime.now(timezone.utc)
    expiry_time = current_time - timedelta(hours=SESSION_RETENTION_HOURS)

    deleted_count = 0

    for session_path in STORAGE_DIR.iterdir():
        if not session_path.is_dir():
            continue

        session_file = session_path / "session.json"

        try:
            with open(session_file, "r", encoding="utf-8") as file:
                session_data = json.load(file)

            last_active = datetime.fromisoformat(
                session_data["last_active"]
            )

            if last_active < expiry_time:
                shutil.rmtree(session_path)
                deleted_count += 1

        except (OSError, ValueError, KeyError, TypeError):
            continue

    return deleted_count


def get_dataset_original_filename(dataset_path):
    info_path = dataset_path / "info.json"

    try:
        with open(info_path, "r", encoding="utf-8") as file:
            info = json.load(file)

        original_name = str(info.get("filename") or "dataset.csv")
        original_name = original_name.replace("\\", "/")

        return Path(original_name).name

    except (OSError, ValueError, TypeError):
        return "dataset.csv"