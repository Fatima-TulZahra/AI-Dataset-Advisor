from fastapi.testclient import TestClient
from app.main import app
from app.models import CleaningHistory
from app.routers import cleaning

def upload_test_dataset(client, csv_data, filename="students.csv"):
    """Register an account and upload a CSV dataset."""

    registration = client.post(
        "/api/auth/register",
        json={
            "name": "Cleaning Test User",
            "email": "cleaning-test@example.com",
            "password": "Password123"
        }
    )
    assert registration.status_code == 200

    response = client.post(
        "/api/datasets/upload",
        files={
            "file": (
                filename,
                csv_data.encode("utf-8"),
                "text/csv"
            )
        }
    )

    assert response.status_code == 200

    return response.json()["dataset_id"]


def test_get_cleaning_suggestions():
    csv_data = """Name,Age,City,Department
Ali,20,Lahore,CS
Sara,,Karachi,CS
ALI,22,Islamabad,CS
Fatima,23,Lahore,CS
Usman,24,Karachi,CS
Ayesha,25,Islamabad,CS
Bilal,26,Lahore,CS
Zara,27,Karachi,CS
Hamza,28,Islamabad,CS
Noor,29,Lahore,CS
"""

    with TestClient(app) as client:

        dataset_id = upload_test_dataset(client, csv_data)

        response = client.get(
            f"/api/datasets/{dataset_id}/cleaning/suggestions"
        )

        assert response.status_code == 200

        result = response.json()

        assert result["dataset_id"] == dataset_id
        assert result["total_suggestions"] > 0

        suggestion_ids = [
            item["id"]
            for item in result["suggestions"]
        ]

        assert "missing_Age" in suggestion_ids
        assert "text_inconsistency_Name" in suggestion_ids
        assert "constant_Department" in suggestion_ids


def test_cleaning_suggestions_dataset_not_found():

    with TestClient(app) as client:

        client.get("/api/session")

        response = client.get(
            "/api/datasets/nonexistent123/cleaning/suggestions"
        )

        assert response.status_code == 404
        assert response.json()["detail"] == "Dataset not found"


def test_auto_cleaning_saves_cleaned_files(fake_supabase_storage):
    csv_data = """Name,Age,City,Department
Ali,20,Lahore,CS
Sara,,Karachi,CS
ahmed,22,Islamabad,CS
Fatima,23,Lahore,CS
Usman,24,Karachi,CS
Ayesha,25,Islamabad,CS
Bilal,26,Lahore,CS
Zara,27,Karachi,CS
Hamza,28,Islamabad,CS
Noor,29,Lahore,CS
"""

    with TestClient(app) as client:

        dataset_id = upload_test_dataset(client, csv_data)

        session_id = client.cookies.get("session_id")
        storage_path = f"{session_id}/{dataset_id}"

        original_content = fake_supabase_storage[
            f"{storage_path}/original.csv"
        ]

        response = client.post(
            f"/api/datasets/{dataset_id}/cleaning/auto"
        )

        assert response.status_code == 200

        result = response.json()

        assert result["status"] == "success"
        assert result["dataset_id"] == dataset_id
        assert result["rows_before"] == 10
        assert result["columns_before"] == 4

        assert f"{storage_path}/auto_cleaned.csv" in fake_supabase_storage
        assert f"{storage_path}/cleaned.csv" in fake_supabase_storage

        # Original dataset must remain unchanged.
        assert fake_supabase_storage[
            f"{storage_path}/original.csv"
        ] == original_content

        # Cleaning history must be saved in the database.
        db = cleaning.SessionLocal()

        try:
            history = (
                db.query(CleaningHistory)
                .filter_by(dataset_id=dataset_id)
                .all()
            )

            assert len(history) == 1
            assert history[0].cleaning_mode == "auto"
            assert history[0].rows_before == 10
            assert history[0].columns_before == 4

        finally:
            db.close()

        


def test_preview_guided_cleaning_does_not_modify_original(
    fake_supabase_storage
):
    csv_data = """Name,Age,City,Department
Ali,20,Lahore,CS
Sara,,Karachi,CS
ahmed,22,Islamabad,CS
Fatima,23,Lahore,CS
Usman,24,Karachi,CS
Ayesha,25,Islamabad,CS
Bilal,26,Lahore,CS
Zara,27,Karachi,CS
Hamza,28,Islamabad,CS
Noor,29,Lahore,CS
"""

    with TestClient(app) as client:

        dataset_id = upload_test_dataset(client, csv_data)

        session_id = client.cookies.get("session_id")
        storage_path = f"{session_id}/{dataset_id}"

        original_path = f"{storage_path}/original.csv"
        original_content = fake_supabase_storage[original_path]

        selected_suggestions = [
            {
                "type": "missing_values",
                "column": "Age",
                "recommended_action": "impute_median"
            }
        ]

        response = client.post(
            f"/api/datasets/{dataset_id}/cleaning/preview",
            json=selected_suggestions
        )

        assert response.status_code == 200

        result = response.json()

        assert result["dataset_id"] == dataset_id
        assert len(result["steps"]) == 1
        assert result["final"]["rows"] == 10

        # Preview must not save cleaned.csv.
        assert f"{storage_path}/cleaned.csv" not in fake_supabase_storage

        # Original must remain unchanged.
        assert fake_supabase_storage[original_path] == original_content


def test_guided_cleaning_apply_saves_cleaned_file(fake_supabase_storage):
    csv_data = """Name,Age,City,Department
Ali,20,Lahore,CS
Sara,,Karachi,CS
ahmed,22,Islamabad,CS
Fatima,23,Lahore,CS
Usman,24,Karachi,CS
Ayesha,25,Islamabad,CS
Bilal,26,Lahore,CS
Zara,27,Karachi,CS
Hamza,28,Islamabad,CS
Noor,29,Lahore,CS
"""

    with TestClient(app) as client:

        dataset_id = upload_test_dataset(client, csv_data)

        session_id = client.cookies.get("session_id")
        storage_path = f"{session_id}/{dataset_id}"

        original_path = f"{storage_path}/original.csv"
        original_content = fake_supabase_storage[original_path]

        selected_suggestions = [
            {
                "type": "missing_values",
                "column": "Age",
                "recommended_action": "impute_median"
            }
        ]

        response = client.post(
            f"/api/datasets/{dataset_id}/cleaning/apply",
            json=selected_suggestions
        )

        assert response.status_code == 200

        result = response.json()

        assert result["status"] == "success"
        assert result["download_available"] is True

        assert f"{storage_path}/cleaned.csv" in fake_supabase_storage

        # Original must remain unchanged.
        assert fake_supabase_storage[original_path] == original_content

                # Guided cleaning history must be saved.
        db = cleaning.SessionLocal()

        try:
            history = (
                db.query(CleaningHistory)
                .filter_by(dataset_id=dataset_id)
                .all()
            )

            assert len(history) == 1
            assert history[0].cleaning_mode == "guided"
            assert history[0].rows_before == 10
            assert history[0].columns_before == 4
            assert len(history[0].actions) == 1

        finally:
            db.close()


def test_download_cleaned_dataset(fake_supabase_storage):
    csv_data = """Name,Age
Ali,20
Sara,21
ali,22
Fatima,23
Usman,24
Ayesha,25
Bilal,26
Zara,27
Hamza,28
Noor,29
"""

    with TestClient(app) as client:

        dataset_id = upload_test_dataset(client, csv_data)

        client.post(
            f"/api/datasets/{dataset_id}/cleaning/apply",
            json=[
                {
                    "type": "text_inconsistency",
                    "column": "Name",
                    "recommended_action": "normalize_text"
                }
            ]
        )

        response = client.get(
            f"/api/datasets/{dataset_id}/cleaning/download"
        )

        assert response.status_code == 200
        assert response.headers["content-type"] == "text/csv; charset=utf-8"
        assert 'filename="students_cleaned.csv"' in response.headers[
            "content-disposition"
        ]

def test_review_cleaning_approved_and_rejected_actions(
    fake_supabase_storage
):
    csv_data = """Student_ID,Name,Age
S001,Ali,20
S002,Sara,21
S003,Ahmed,22
S004,Fatima,23
S005,Usman,24
S006,Ayesha,25
S007,Bilal,26
S008,Zara,27
S009,Hamza,28
S010,Noor,200
"""

    with TestClient(app) as client:

        dataset_id = upload_test_dataset(client, csv_data)

        session_id = client.cookies.get("session_id")
        storage_path = f"{session_id}/{dataset_id}"

        # Run automatic cleaning first.
        auto_response = client.post(
            f"/api/datasets/{dataset_id}/cleaning/auto"
        )

        assert auto_response.status_code == 200

        original_path = f"{storage_path}/original.csv"
        auto_path = f"{storage_path}/auto_cleaned.csv"

        original_content = fake_supabase_storage[original_path]
        auto_content = fake_supabase_storage[auto_path]

        # Approve ID-column removal but reject outlier action.
        response = client.post(
            f"/api/datasets/{dataset_id}/cleaning/review",
            json={
                "approved_action_ids": [
                    "id_column_Student_ID"
                ]
            }
        )

        assert response.status_code == 200

        result = response.json()

        assert result["status"] == "success"
        assert len(result["approved_actions"]) == 1
        assert result["approved_actions"][0]["suggestion"]["id"] == (
            "id_column_Student_ID"
        )

        assert "outliers_Age" in result["rejected_actions"]

        # Approved ID column should be removed.
        assert "Student_ID" not in result["preview"][0]

        # Rejected outlier action should not add a flag column.
        assert "Age_is_outlier" not in result["preview"][0]

        assert f"{storage_path}/cleaned.csv" in fake_supabase_storage

        # Original and automatic-cleaning results must remain unchanged.
        assert fake_supabase_storage[original_path] == original_content
        assert fake_supabase_storage[auto_path] == auto_content

        # Review cleaning history must save approved and rejected actions.
        db = cleaning.SessionLocal()

        try:
            history = (
                db.query(CleaningHistory)
                .filter_by(dataset_id=dataset_id)
                .all()
            )

            assert len(history) == 2

            review_history = next(
                item for item in history
                if item.cleaning_mode == "review"
            )

            assert len(review_history.actions) == 2

            assert any(
                action["status"] == "approved"
                for action in review_history.actions
            )

            assert any(
                action["status"] == "rejected"
                for action in review_history.actions
            )

            assert "outliers_Age" in (
                review_history.report["rejected_actions"]
            )

        finally:
            db.close()


def test_review_cleaning_before_auto_returns_error():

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

        dataset_id = upload_test_dataset(client, csv_data)

        response = client.post(
            f"/api/datasets/{dataset_id}/cleaning/review",
            json={
                "approved_action_ids": []
            }
        )

        assert response.status_code == 400

        assert response.json()["detail"] == (
            "Run automatic cleaning before reviewing actions."
        )
