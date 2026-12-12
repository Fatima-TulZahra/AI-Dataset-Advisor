# from fastapi import FastAPI, Depends
# from fastapi.testclient import TestClient

# from app.dependencies import get_current_session
# from app.services import storage_service


# app = FastAPI()


# @app.get("/test-session")
# def read_session(
#     session_id=Depends(get_current_session)
# ):
#     return {"session_id": session_id}


# def test_missing_session():
#     with TestClient(app) as client:
#         response = client.get("/test-session")

#         assert response.status_code == 404


# def test_valid_session(tmp_path, monkeypatch):
#     monkeypatch.setattr(
#         storage_service, "STORAGE_DIR", tmp_path
#     )

#     from uuid import uuid4

#     session_id = str(uuid4())

#     storage_service.create_session_storage(session_id)

#     with TestClient(app) as client:
#         client.cookies.set("session_id", session_id)

#         response = client.get("/test-session")

#         assert response.status_code == 200
#         assert response.json()["session_id"] == session_id


# def test_invalid_session():
#     with TestClient(app) as client:
#         client.cookies.set("session_id", "invalid-session")

#         response = client.get("/test-session")

#         assert response.status_code == 404

from fastapi import FastAPI, Depends
from fastapi.testclient import TestClient

from app.dependencies import get_current_session
from app.services import storage_service, session_service


app = FastAPI()


@app.get("/test-session")
def read_session(
    session_id=Depends(get_current_session)
):
    return {"session_id": session_id}


def test_missing_session():
    with TestClient(app) as client:
        response = client.get("/test-session")

        assert response.status_code == 404


def test_valid_session(tmp_path, monkeypatch):
    monkeypatch.setattr(
        storage_service, "STORAGE_DIR", tmp_path
    )

    session_id, created = session_service.get_or_create_session()

    assert created is True

    with TestClient(app) as client:
        client.cookies.set("session_id", session_id)

        response = client.get("/test-session")

        assert response.status_code == 200
        assert response.json()["session_id"] == session_id


def test_invalid_session():
    with TestClient(app) as client:
        client.cookies.set("session_id", "invalid-session")

        response = client.get("/test-session")

        assert response.status_code == 404