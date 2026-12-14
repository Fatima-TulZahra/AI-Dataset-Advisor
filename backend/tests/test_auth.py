from fastapi.testclient import TestClient

from app.main import app
from app.services import auth_service, storage_service
from datetime import datetime, timezone, timedelta

from app.models import Session, Dataset, CleaningHistory
from app.routers import auth

def test_register_success(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    with TestClient(app) as client:
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Fatima",
                "email": "fatima@example.com",
                "password": "Password123"
            }
        )

        assert response.status_code == 200

        data = response.json()

        assert data["user"]["name"] == "Fatima"
        assert data["user"]["email"] == "fatima@example.com"
        assert "password_hash" not in data["user"]
        assert "salt" not in data["user"]
        assert client.cookies.get("session_id") is not None


def test_register_duplicate_email(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    with TestClient(app) as client:
        payload = {
            "name": "Fatima",
            "email": "fatima@example.com",
            "password": "Password123"
        }

        first = client.post("/api/auth/register", json=payload)
        second = client.post("/api/auth/register", json=payload)

        assert first.status_code == 200
        assert second.status_code == 400
        assert "already exists" in second.json()["detail"]


def test_register_invalid_password():
    with TestClient(app) as client:
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Fatima",
                "email": "fatima@example.com",
                "password": "123"
            }
        )

        assert response.status_code == 400


def test_login_success(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    auth_service.create_user(
        "Fatima",
        "fatima@example.com",
        "Password123"
    )

    with TestClient(app) as client:
        response = client.post(
            "/api/auth/login",
            json={
                "email": "fatima@example.com",
                "password": "Password123"
            }
        )

        assert response.status_code == 200
        assert response.json()["user"]["email"] == "fatima@example.com"
        assert client.cookies.get("session_id") is not None


def test_login_invalid_password():
    auth_service.create_user(
        "Fatima",
        "fatima@example.com",
        "Password123"
    )

    with TestClient(app) as client:
        response = client.post(
            "/api/auth/login",
            json={
                "email": "fatima@example.com",
                "password": "WrongPassword"
            }
        )

        assert response.status_code == 401


def test_current_user_authenticated(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    with TestClient(app) as client:
        client.post(
            "/api/auth/register",
            json={
                "name": "Fatima",
                "email": "fatima@example.com",
                "password": "Password123"
            }
        )

        response = client.get("/api/auth/me")

        assert response.status_code == 200
        assert response.json()["user"]["email"] == "fatima@example.com"


def test_current_user_unauthenticated():
    with TestClient(app) as client:
        response = client.get("/api/auth/me")

        assert response.status_code == 401


def test_logout(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    with TestClient(app) as client:
        client.post(
            "/api/auth/register",
            json={
                "name": "Fatima",
                "email": "fatima@example.com",
                "password": "Password123"
            }
        )

        session_id = client.cookies.get("session_id")

        response = client.post("/api/auth/logout")

        assert response.status_code == 200
        assert response.json()["message"] == "Logged out successfully."

        assert not (tmp_path / session_id).exists()

        response = client.get("/api/auth/me")

        assert response.status_code == 401

def test_login_regenerates_session_id(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    auth_service.create_user(
        "Fatima",
        "fatima@example.com",
        "Password123"
    )

    with TestClient(app) as client:
        client.get("/api/session")
        old_session_id = client.cookies.get("session_id")

        response = client.post(
            "/api/auth/login",
            json={
                "email": "fatima@example.com",
                "password": "Password123"
            }
        )

        assert response.status_code == 200

        new_session_id = client.cookies.get("session_id")

        assert new_session_id != old_session_id

def test_login_preserves_dataset_and_cleaning_history(
    tmp_path,
    monkeypatch
):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    user = auth_service.create_user(
        "Fatima",
        "fatima@example.com",
        "Password123"
    )

    with TestClient(app) as client:

        # Create anonymous session
        client.get("/api/session")
        old_session_id = client.cookies.get("session_id")

        # Create dataset and cleaning history
        db = auth.SessionLocal()

        try:
            dataset = Dataset(
                session_id=old_session_id,
                user_id=None,
                filename="test.csv",
                file_type="csv",
                rows=10,
                columns=2,
                status="uploaded",
                storage_path=f"{old_session_id}/test-dataset"
            )

            db.add(dataset)
            db.flush()

            dataset_id = dataset.id

            history = CleaningHistory(
                dataset_id=dataset_id,
                cleaning_mode="auto",
                actions=[],
                report={},
                rows_before=10,
                rows_after=9,
                columns_before=2,
                columns_after=2
            )

            db.add(history)
            db.commit()

            history_id = history.id

        finally:
            db.close()

        # Create a local file in the old session folder
        old_folder = tmp_path / old_session_id
        marker_file = old_folder / "marker.txt"
        marker_file.write_text("Preserve this file")

        # Login
        response = client.post(
            "/api/auth/login",
            json={
                "email": "fatima@example.com",
                "password": "Password123"
            }
        )

        assert response.status_code == 200

        new_session_id = client.cookies.get("session_id")

        assert new_session_id != old_session_id

        # Verify dataset and history
        db = auth.SessionLocal()

        try:
            saved_dataset = db.get(Dataset, dataset_id)
            saved_history = db.get(CleaningHistory, history_id)

            assert saved_dataset is not None
            assert saved_dataset.session_id == new_session_id
            assert saved_dataset.user_id == user["id"]

            assert saved_history is not None
            assert saved_history.dataset_id == dataset_id

            assert db.get(Session, old_session_id) is None
            assert db.get(Session, new_session_id) is not None

        finally:
            db.close()

        # Verify local storage was moved
        assert not old_folder.exists()

        new_folder = tmp_path / new_session_id

        assert new_folder.exists()
        assert (new_folder / "marker.txt").read_text() == (
            "Preserve this file"
        )