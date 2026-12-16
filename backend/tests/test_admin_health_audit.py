from fastapi.testclient import TestClient

from app.main import app
from app.models import User, AuditLog
from app.routers import admin


def make_admin(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Test Admin",
            "email": "health-admin@example.com",
            "password": "Password123"
        }
    )
    assert response.status_code == 200

    db = admin.SessionLocal()
    try:
        user = db.query(User).filter(
            User.email == "health-admin@example.com"
        ).first()
        user.role = "admin"
        db.commit()
    finally:
        db.close()


def test_admin_health_endpoint_returns_safe_status():
    with TestClient(app) as client:
        make_admin(client)
        response = client.get("/api/admin/health")

    assert response.status_code == 200
    data = response.json()
    assert data["database"] == "healthy"
    assert data["api"] == "healthy"
    assert "SUPABASE_SECRET_KEY" not in str(data)


def test_admin_audit_logs_records_admin_access():
    with TestClient(app) as client:
        make_admin(client)
        response = client.get("/api/admin/audit-logs")

    assert response.status_code == 200
    data = response.json()
    assert data["total"] >= 1
    assert any(
        item["request_path"] == "/api/admin/audit-logs"
        for item in data["items"]
    )


def test_admin_health_rejects_normal_user():
    with TestClient(app) as client:
        response = client.post(
            "/api/auth/register",
            json={
                "name": "Normal User",
                "email": "health-user@example.com",
                "password": "Password123"
            }
        )
        assert response.status_code == 200
        response = client.get("/api/admin/health")

    assert response.status_code == 403
