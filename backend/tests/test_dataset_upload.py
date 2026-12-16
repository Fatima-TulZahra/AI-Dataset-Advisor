from fastapi.testclient import TestClient

from io import BytesIO
import pandas as pd

from app.main import app
from app.services import storage_service
from app.models import Dataset
from app.routers import datasets


def create_csv(rows=10):
    content = "Name,Age,Marks\n"

    for number in range(rows):
        content += f"Student{number},{18 + number},80\n"

    return content

def create_excel(rows=10):
    dataframe = pd.DataFrame({
        "Name": [f"Student{i}" for i in range(rows)],
        "Age": [18 + i for i in range(rows)],
        "Marks": [80 + i for i in range(rows)]
    })

    buffer = BytesIO()

    with pd.ExcelWriter(buffer, engine="openpyxl") as writer:
        dataframe.to_excel(
            writer,
            sheet_name="Marks",
            index=False
        )

        dataframe.to_excel(
            writer,
            sheet_name="Attendance",
            index=False
        )

    buffer.seek(0)
    return buffer.getvalue()


def test_valid_csv_upload(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.csv",
                    create_csv().encode(),
                    "text/csv"
                )
            }
        )

        assert response.status_code == 200

        data = response.json()

        assert "dataset_id" in data
        assert data["filename"] == "students.csv"


def test_invalid_file_extension(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.txt",
                    create_csv().encode(),
                    "text/plain"
                )
            }
        )

        assert response.status_code == 400


def test_csv_with_fewer_than_10_rows(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "small.csv",
                    create_csv(5).encode(),
                    "text/csv"
                )
            }
        )

        assert response.status_code == 400

def test_upload_without_session():
    with TestClient(app) as client:
        response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.csv",
                    create_csv().encode(),
                    "text/csv"
                )
            }
        )

        assert response.status_code == 404


def test_upload_file_too_large(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        large_content = b"A" * (20 * 1024 * 1024 + 1)

        response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "large.csv",
                    large_content,
                    "text/csv"
                )
            }
        )

        assert response.status_code == 413

def test_valid_excel_upload(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.xlsx",
                    create_excel(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                )
            }
        )

        assert response.status_code == 200

        data = response.json()

        assert data["filename"] == "students.xlsx"
        assert "Marks" in data["sheets"]
        assert "Attendance" in data["sheets"]

def test_select_excel_sheet(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        upload_response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.xlsx",
                    create_excel(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                )
            }
        )

        dataset_id = upload_response.json()["dataset_id"]

        response = client.post(
            f"/api/datasets/{dataset_id}/select-sheet",
            params={"sheet_name": "Marks"}
        )

        assert response.status_code == 200
        assert response.json()["selected_sheet"] == "Marks"
        assert response.json()["rows"] == 10

def test_invalid_excel_sheet(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        upload_response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.xlsx",
                    create_excel(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                )
            }
        )

        dataset_id = upload_response.json()["dataset_id"]

        response = client.post(
            f"/api/datasets/{dataset_id}/select-sheet",
            params={"sheet_name": "InvalidSheet"}
        )

        assert response.status_code == 400

def test_csv_metadata_saved_in_database(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.csv",
                    create_csv().encode(),
                    "text/csv"
                )
            }
        )

        assert response.status_code == 200

        dataset_id = response.json()["dataset_id"]

        db = datasets.SessionLocal()

        try:
            dataset = db.get(Dataset, dataset_id)

            assert dataset is not None
            assert dataset.filename == "students.csv"
            assert dataset.file_type == "csv"
            assert dataset.rows == 10
            assert dataset.columns == 3
            assert dataset.status == "ready"
            assert dataset.storage_path is not None

        finally:
            db.close()


def test_list_my_datasets(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        upload_response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.csv",
                    create_csv().encode(),
                    "text/csv"
                )
            }
        )

        assert upload_response.status_code == 200

        dataset_id = upload_response.json()["dataset_id"]

        response = client.get("/api/datasets")

        assert response.status_code == 200

        data = response.json()["datasets"]

        assert len(data) == 1
        assert data[0]["dataset_id"] == dataset_id
        assert data[0]["filename"] == "students.csv"
        assert data[0]["rows"] == 10
        assert data[0]["columns"] == 3
        assert data[0]["status"] == "ready"

def test_excel_metadata_updated_after_sheet_selection(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Test User",
                "email": "test@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        upload_response = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.xlsx",
                    create_excel(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                )
            }
        )

        assert upload_response.status_code == 200

        dataset_id = upload_response.json()["dataset_id"]

        response = client.post(
            f"/api/datasets/{dataset_id}/select-sheet",
            params={"sheet_name": "Marks"}
        )

        assert response.status_code == 200

        db = datasets.SessionLocal()

        try:
            dataset = db.get(Dataset, dataset_id)

            assert dataset is not None
            assert dataset.file_type == "xlsx"
            assert dataset.selected_sheet == "Marks"
            assert dataset.rows == 10
            assert dataset.columns == 3
            assert dataset.status == "ready"

        finally:
            db.close()


def test_daily_upload_limit_blocks_fourth_csv(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Quota User",
                "email": "quota@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        for number in range(3):
            response = client.post(
                "/api/datasets/upload",
                files={
                    "file": (
                        f"students{number}.csv",
                        create_csv().encode(),
                        "text/csv"
                    )
                }
            )
            assert response.status_code == 200
            assert response.json()["usage"]["remaining"] == 2 - number

        fourth = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students4.csv",
                    create_csv().encode(),
                    "text/csv"
                )
            }
        )

        assert fourth.status_code == 429
        assert fourth.json()["detail"]["code"] == "daily_upload_limit_reached"

        usage = client.get("/api/datasets/usage")
        assert usage.status_code == 200
        assert usage.json()["used"] == 3
        assert usage.json()["remaining"] == 0


def test_excel_upload_counts_only_after_sheet_selection(tmp_path, monkeypatch):
    monkeypatch.setattr(storage_service, "STORAGE_DIR", tmp_path)

    with TestClient(app) as client:
        registration = client.post(
            "/api/auth/register",
            json={
                "name": "Excel Quota User",
                "email": "excel-quota@example.com",
                "password": "Password123"
            }
        )
        assert registration.status_code == 200

        upload = client.post(
            "/api/datasets/upload",
            files={
                "file": (
                    "students.xlsx",
                    create_excel(),
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                )
            }
        )
        assert upload.status_code == 200

        usage_before = client.get("/api/datasets/usage")
        assert usage_before.status_code == 200
        assert usage_before.json()["used"] == 0

        dataset_id = upload.json()["dataset_id"]
        finalized = client.post(
            f"/api/datasets/{dataset_id}/select-sheet",
            params={"sheet_name": "Marks"}
        )

        assert finalized.status_code == 200
        assert finalized.json()["usage"]["used"] == 1
        assert finalized.json()["usage"]["remaining"] == 2

        usage_after = client.get("/api/datasets/usage")
        assert usage_after.status_code == 200
        assert usage_after.json()["used"] == 1
        assert usage_after.json()["remaining"] == 2
