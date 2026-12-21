from fastapi.testclient import TestClient

from app.main import app
from app.services import storage_service, session_service
from app.models import Dataset

def test_successful_dataset_profiling(tmp_path, monkeypatch):

    # Use temporary storage for testing
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    # Create a CSV dataset with 10 rows
    csv_data = """Name,Age
Ali,20
Sara,21
Ahmed,22
Fatima,23
Usman,24
Ayesha,25
Bilal,26
Zara,27
Hamza,28
Noor,29
"""

    with TestClient(app) as client:

        # Register and authenticate a user before uploading.
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Profiling Test User",
                "email": "profiling-test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        # Upload CSV
        upload_response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.csv",
                    csv_data.encode(),
                    "text/csv"
                )
            }
        )

        assert upload_response.status_code == 200

        dataset_id = upload_response.json()["dataset_id"]

        # Request dataset profiling
        response = client.get(
            f"/api/datasets/{dataset_id}/profile"
        )

        assert response.status_code == 200

        result = response.json()

        assert result["rows"] == 10
        assert result["columns"] == 2
        assert result["duplicate_rows"] == 0

        assert result["numeric_statistics"]["Age"]["mean"] == 24.5

def test_profile_nonexistent_dataset(tmp_path, monkeypatch):

    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:

        client.get("/api/session")

        response = client.get(
            "/api/datasets/nonexistent123/profile"
        )

        assert response.status_code == 404
        assert response.json()["detail"] == "Dataset not found"

def test_profile_missing_original_file(tmp_path, monkeypatch):

    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:

        # Create session
        client.get("/api/session")

        session_id = client.cookies.get("session_id")

        dataset_id = "123e4567-e89b-12d3-a456-426614174000"

        # Create dataset metadata without uploading original.csv
        db = session_service.SessionLocal()

        try:
            dataset = Dataset(
                id=dataset_id,
                session_id=session_id,
                filename="students.csv",
                file_type="csv",
                status="ready",
                storage_path=f"{session_id}/{dataset_id}"
            )

            db.add(dataset)
            db.commit()

        finally:
            db.close()

        # Request profiling
        response = client.get(
            f"/api/datasets/{dataset_id}/profile"
        )

        assert response.status_code == 404

        assert response.json()["detail"] == (
            "Original dataset not found. Please select an Excel sheet first."
        )
        
def test_user_cannot_access_another_users_dataset(tmp_path, monkeypatch):

    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    csv_data = """Name,Age
    Ali,20
    Sara,21
    Ahmed,22
    Fatima,23
    Usman,24
    Ayesha,25
    Bilal,26
    Zara,27
    Hamza,28
    Noor,29
    """

    # User A registers and uploads a dataset.
    with TestClient(app) as user_a:

        registration_a = user_a.post(
            "/api/auth/register",
            json={
                "name": "User A",
                "email": "user-a-profile@example.com",
                "password": "Password123"
            }
        )
        assert registration_a.status_code == 200

        upload_response = user_a.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.csv",
                    csv_data.encode(),
                    "text/csv"
                )
            }
        )

        assert upload_response.status_code == 200

        dataset_id = upload_response.json()["dataset_id"]

        # User B registers a separate account.
        with TestClient(app) as user_b:

            registration_b = user_b.post(
                "/api/auth/register",
                json={
                    "name": "User B",
                    "email": "user-b-profile@example.com",
                    "password": "Password123"
                }
            )
            assert registration_b.status_code == 200

            # User B tries to access User A's dataset.
            response = user_b.get(
                f"/api/datasets/{dataset_id}/profile"
            )

            assert response.status_code == 404
            assert response.json()["detail"] == "Dataset not found"