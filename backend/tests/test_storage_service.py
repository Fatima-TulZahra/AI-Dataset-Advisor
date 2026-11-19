import json
from datetime import datetime, timezone, timedelta
from uuid import uuid4

from app.services import storage_service


def test_create_session_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    session_id = str(uuid4())

    session_path = storage_service.create_session_storage(session_id)

    assert session_path.exists()
    assert (session_path / "session.json").exists()


def test_create_dataset_storage(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    session_id = str(uuid4())
    dataset_id = str(uuid4())

    storage_service.create_session_storage(session_id)

    dataset_path = storage_service.create_dataset_storage(
        session_id, dataset_id
    )

    assert dataset_path.exists()


def test_dataset_isolation(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    session_a = str(uuid4())
    session_b = str(uuid4())
    dataset_id = str(uuid4())

    storage_service.create_session_storage(session_a)
    storage_service.create_session_storage(session_b)

    storage_service.create_dataset_storage(session_a, dataset_id)

    result = storage_service.get_dataset_path(session_b, dataset_id)

    assert result is None


def test_delete_dataset(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    session_id = str(uuid4())
    dataset_id = str(uuid4())

    storage_service.create_session_storage(session_id)
    storage_service.create_dataset_storage(session_id, dataset_id)

    result = storage_service.delete_dataset_storage(
        session_id, dataset_id
    )

    assert result is True


def test_cleanup_expired_sessions(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    session_id = str(uuid4())
    session_path = storage_service.create_session_storage(session_id)

    session_file = session_path / "session.json"

    old_time = datetime.now(timezone.utc) - timedelta(hours=3)

    session_data = {
        "created_at": old_time.isoformat(),
        "last_active": old_time.isoformat()
    }

    with open(session_file, "w", encoding="utf-8") as file:
        json.dump(session_data, file)

    deleted = storage_service.cleanup_expired_sessions()

    assert deleted == 1
    assert not session_path.exists()