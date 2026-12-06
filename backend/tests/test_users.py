"""People are added and kept in step with their token (R-USER-1, R-USER-3)."""

import time

import pytest
from sqlalchemy import event, select

from backend.app.auth import AUDIENCE, name_from
from backend.app.tables import users


def _token(app, person_id="person-1", email="priya@example.com", **metadata) -> dict[str, str]:
    keys = app.state.test_keys
    now = int(time.time())
    claims = {
        "sub": person_id,
        "email": email,
        "aud": AUDIENCE,
        "iss": keys.issuer,
        "exp": now + 600,
        "user_metadata": metadata,
    }
    return {"Authorization": f"Bearer {keys.sign(claims)}"}


def _people(engine) -> list[tuple]:
    with engine.connect() as conn:
        return [tuple(r) for r in conn.execute(select(users.c.id, users.c.email, users.c.name))]


@pytest.fixture
def user_writes(engine) -> list[str]:
    """Every INSERT or UPDATE on the users table."""
    seen: list[str] = []

    @event.listens_for(engine, "before_cursor_execute")
    def _watch(_conn, _cursor, statement, *_args):
        if statement.startswith(("INSERT INTO users", "UPDATE users")):
            seen.append(statement)

    return seen


def test_r_user_1_first_request_adds_the_person(anon_app, anon_client, engine):
    anon_client.get("/api/me", headers=_token(anon_app, full_name="Priya Shah"))
    assert _people(engine) == [("person-1", "priya@example.com", "Priya Shah")]


def test_r_user_3_a_changed_name_or_email_shows_on_old_records(anon_app, anon_client, engine):
    headers = _token(anon_app, full_name="Priya Shah")
    org = anon_client.post("/api/organizations", json={"name": "Acme"}, headers=headers).json()
    renamed = _token(anon_app, email="priya.r@example.com", full_name="Priya Raman")
    me = anon_client.get("/api/me", headers=renamed).json()
    assert me == {"id": "person-1", "name": "Priya Raman", "email": "priya.r@example.com"}
    detail = anon_client.get(f"/api/organizations/{org['id']}", headers=renamed).json()
    assert detail["created_by_name"] == "Priya Raman"
    assert _people(engine) == [("person-1", "priya.r@example.com", "Priya Raman")]


def test_no_write_when_nothing_changed(anon_app, anon_client, user_writes):
    headers = _token(anon_app, full_name="Priya Shah")
    for _ in range(3):
        anon_client.get("/api/me", headers=headers)
    assert len(user_writes) == 1


def test_no_write_when_a_new_process_sees_the_same_person(anon_app, anon_client, user_writes):
    headers = _token(anon_app, full_name="Priya Shah")
    anon_client.get("/api/me", headers=headers)
    anon_app.state.known_people.clear()  # as after a restart
    anon_client.get("/api/me", headers=headers)
    assert len(user_writes) == 1


def test_r_user_1_the_name_falls_back_to_the_email(anon_app, anon_client):
    me = anon_client.get("/api/me", headers=_token(anon_app)).json()
    assert me["name"] == "priya@example.com"


@pytest.mark.parametrize(
    "metadata,expected",
    [
        ({"full_name": "Priya Shah", "name": "P"}, "Priya Shah"),
        ({"name": "Priya S"}, "Priya S"),
        ({"display_name": "Priya"}, "Priya"),
        ({"full_name": "   "}, "priya@example.com"),
        ({}, "priya@example.com"),
    ],
)
def test_r_user_1_name_from_the_metadata_fields(metadata, expected):
    claims = {"sub": "p", "email": "priya@example.com", "user_metadata": metadata}
    assert name_from(claims) == expected


def test_r_user_1_no_email_falls_back_to_the_id():
    assert name_from({"sub": "person-1"}) == "person-1"
