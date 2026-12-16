from fastapi.testclient import TestClient

from app.main import app
from app.models import User
from app.routers import admin


def register_user(client, email):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Admin Test",
            "email": email,
            "password": "Password123"
        }
    )
    assert response.status_code == 200


def test_admin_api_rejects_unauthenticated_user():
    with TestClient(app) as client:
        response = client.get("/api/admin/users")

    assert response.status_code == 401


def test_admin_api_rejects_normal_user():
    with TestClient(app) as client:
        register_user(client, "normal@example.com")

        response = client.get("/api/admin/users")

    assert response.status_code == 403


def test_admin_api_allows_admin_user():
    with TestClient(app) as client:
        register_user(client, "admin@example.com")

        db = admin.SessionLocal()
        try:
            user = db.query(User).filter(
                User.email == "admin@example.com"
            ).first()
            assert user is not None
            user.role = "admin"
            db.commit()
        finally:
            db.close()

        response = client.get("/api/admin/users")

    assert response.status_code == 200
    data = response.json()
    assert data["total"] == 1
    assert data["items"][0]["email"] == "admin@example.com"
    assert data["items"][0]["role"] == "admin"
