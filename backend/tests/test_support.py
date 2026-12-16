from fastapi.testclient import TestClient

from app.main import app
from app.models import User, AuditLog
from app.routers import support


def register(client, email, name="Support Test User"):
    response = client.post(
        "/api/auth/register",
        json={
            "name": name,
            "email": email,
            "password": "Password123"
        }
    )
    assert response.status_code == 200


def make_admin(client, email):
    register(client, email, "Support Admin")

    db = support.SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        assert user is not None
        user.role = "admin"
        db.commit()
    finally:
        db.close()


def create_ticket(client):
    return client.post(
        "/api/support/tickets",
        json={
            "subject": "Upload problem",
            "category": "Technical",
            "message": "My dataset upload is not completing."
        }
    )


def test_user_can_create_and_list_support_ticket():
    with TestClient(app) as client:
        register(client, "ticket-user@example.com")

        created = create_ticket(client)
        assert created.status_code == 201
        assert created.json()["subject"] == "Upload problem"
        assert created.json()["status"] == "open"

        listed = client.get("/api/support/tickets")
        assert listed.status_code == 200
        assert listed.json()["total"] == 1


def test_user_cannot_access_another_users_ticket():
    with TestClient(app) as owner, TestClient(app) as other:
        register(owner, "ticket-owner@example.com")
        created = create_ticket(owner)
        ticket_id = created.json()["id"]

        register(other, "ticket-other@example.com")
        response = other.get(f"/api/support/tickets/{ticket_id}")

    assert response.status_code == 404


def test_admin_can_list_and_update_ticket_with_audit_log():
    with TestClient(app) as user_client, TestClient(app) as admin_client:
        register(user_client, "ticket-customer@example.com")
        created = create_ticket(user_client)
        ticket_id = created.json()["id"]

        make_admin(admin_client, "ticket-admin@example.com")

        listed = admin_client.get("/api/admin/support/tickets")
        assert listed.status_code == 200
        assert listed.json()["total"] == 1
        assert listed.json()["items"][0]["user_email"] == "ticket-customer@example.com"

        updated = admin_client.patch(
            f"/api/admin/support/tickets/{ticket_id}",
            json={
                "status": "in_progress",
                "priority": "high",
                "admin_response": "We are checking this issue."
            }
        )

        assert updated.status_code == 200
        assert updated.json()["status"] == "in_progress"
        assert updated.json()["priority"] == "high"
        assert updated.json()["admin_response"] == "We are checking this issue."

        db = support.SessionLocal()
        try:
            log = db.query(AuditLog).filter(
                AuditLog.action == "support.ticket_updated",
                AuditLog.target_id == str(ticket_id)
            ).first()
            assert log is not None
            assert "status" in log.details["changed_fields"]
        finally:
            db.close()


def test_support_api_rejects_unauthenticated_requests():
    with TestClient(app) as client:
        response = client.get("/api/support/tickets")

    assert response.status_code == 401
