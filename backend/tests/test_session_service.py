# import json
# from datetime import datetime, timezone, timedelta

# from app.services import session_service


# def test_create_new_session(tmp_path, monkeypatch):
#     monkeypatch.setattr(
#         "app.services.storage_service.STORAGE_DIR", tmp_path
#     )

#     session_id, created = session_service.get_or_create_session()

#     assert created is True
#     assert len(session_id) == 36


# def test_existing_session(tmp_path, monkeypatch):
#     monkeypatch.setattr(
#         "app.services.storage_service.STORAGE_DIR", tmp_path
#     )

#     session_id, created = session_service.get_or_create_session()

#     session_id_2, created_2 = session_service.get_or_create_session(
#         session_id
#     )

#     assert session_id == session_id_2
#     assert created_2 is False


# def test_expired_session(tmp_path, monkeypatch):
#     monkeypatch.setattr(
#         "app.services.storage_service.STORAGE_DIR", tmp_path
#     )

#     session_id, created = session_service.get_or_create_session()

#     session_path = session_service.get_session_path(session_id)
#     session_file = session_path / "session.json"

#     old_time = datetime.now(timezone.utc) - timedelta(hours=3)

#     with open(session_file, "r", encoding="utf-8") as file:
#         data = json.load(file)

#     data["last_active"] = old_time.isoformat()

#     with open(session_file, "w", encoding="utf-8") as file:
#         json.dump(data, file)

#     new_session_id, new_created = session_service.get_or_create_session(
#         session_id
#     )

#     assert new_created is True
#     assert new_session_id != session_id

from datetime import datetime, timezone, timedelta

from app.models import Session
from app.services import session_service


def test_create_new_session(tmp_path, monkeypatch):
    monkeypatch.setattr(
        "app.services.storage_service.STORAGE_DIR", tmp_path
    )

    session_id, created = session_service.get_or_create_session()

    assert created is True
    assert len(session_id) == 36


def test_existing_session(tmp_path, monkeypatch):
    monkeypatch.setattr(
        "app.services.storage_service.STORAGE_DIR", tmp_path
    )

    session_id, created = session_service.get_or_create_session()

    session_id_2, created_2 = session_service.get_or_create_session(
        session_id
    )

    assert session_id == session_id_2
    assert created_2 is False


def test_expired_session(tmp_path, monkeypatch):
    monkeypatch.setattr(
        "app.services.storage_service.STORAGE_DIR", tmp_path
    )

    session_id, created = session_service.get_or_create_session()

    db = session_service.SessionLocal()

    try:
        session = db.get(Session, session_id)

        session.expires_at = (
            datetime.now(timezone.utc) - timedelta(hours=3)
        )

        db.commit()

    finally:
        db.close()

    new_session_id, new_created = session_service.get_or_create_session(
        session_id
    )

    assert new_created is True
    assert new_session_id != session_id