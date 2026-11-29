from fastapi.testclient import TestClient

from io import BytesIO
import pandas as pd

from app.main import app
from app.services import storage_service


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
        client.get("/api/session")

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
        client.get("/api/session")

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
        client.get("/api/session")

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
        client.get("/api/session")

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
        client.get("/api/session")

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
        client.get("/api/session")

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
        client.get("/api/session")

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