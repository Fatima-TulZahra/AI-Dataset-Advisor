from fastapi.testclient import TestClient

from app.main import app
from app.services import storage_service


def test_get_session(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        response = client.get("/api/session")

        assert response.status_code == 200
        assert response.json() == {
            "session_id_created": True
        }

        response = client.get("/api/session")

        assert response.status_code == 200
        assert response.json() == {
            "session_id_created": False
        }


def test_delete_session(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        client.get("/api/session")

        session_id = client.cookies.get("session_id")

        response = client.delete("/api/session")

        assert response.status_code == 200
        assert response.json() == {"deleted": True}

        session_path = tmp_path / session_id

        assert not session_path.exists()