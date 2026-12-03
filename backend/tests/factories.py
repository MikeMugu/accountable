"""Small builders that create records through the API and return the JSON."""

from typing import Any

from fastapi.testclient import TestClient


def _post(client: TestClient, path: str, body: dict[str, Any]) -> dict[str, Any]:
    response = client.post(path, json=body)
    assert response.status_code == 201, response.text
    return response.json()


def org(client: TestClient, **fields: Any) -> dict[str, Any]:
    return _post(client, "/api/organizations", {"name": "Acme", **fields})


def contact(client: TestClient, **fields: Any) -> dict[str, Any]:
    return _post(client, "/api/contacts", {"name": "Ada Lovelace", **fields})


def deal(client: TestClient, **fields: Any) -> dict[str, Any]:
    return _post(client, "/api/deals", {"name": "Acme renewal", "value": 10000, **fields})


def activity(client: TestClient, **fields: Any) -> dict[str, Any]:
    body = {
        "type": "note",
        "description": "Spoke to them",
        "occurred_at": "2026-11-20T10:00:00Z",
        **fields,
    }
    return _post(client, "/api/activities", body)


def patch(client: TestClient, path: str, **fields: Any) -> dict[str, Any]:
    response = client.patch(path, json=fields)
    assert response.status_code == 200, response.text
    return response.json()


def move(client: TestClient, deal_id: int, stage: str, position: int = 0) -> dict[str, Any]:
    response = client.post(
        f"/api/deals/{deal_id}/move", json={"stage": stage, "position": position}
    )
    assert response.status_code == 200, response.text
    return response.json()


def column(pipeline: dict[str, Any], stage: str) -> dict[str, Any]:
    return next(c for c in pipeline["columns"] if c["stage"] == stage)
