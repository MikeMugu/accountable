import pytest

from . import factories as f


def errors(response):
    assert response.status_code == 422, response.text
    return {e["field"]: e["message"] for e in response.json()["detail"]}


@pytest.mark.parametrize(
    "path,body,field",
    [
        ("/api/organizations", {}, "name"),
        ("/api/organizations", {"name": "   "}, "name"),
        ("/api/contacts", {}, "name"),
        ("/api/deals", {"value": 10}, "name"),
        ("/api/deals", {"name": "D"}, "value"),
        (
            "/api/activities",
            {"description": "x", "occurred_at": "2026-11-01T10:00:00Z", "contact_id": 1},
            "type",
        ),
        (
            "/api/activities",
            {"type": "note", "occurred_at": "2026-11-01T10:00:00Z", "contact_id": 1},
            "description",
        ),
        ("/api/activities", {"type": "note", "description": "x", "contact_id": 1}, "occurred_at"),
    ],
)
def test_r_rec_1_required_fields_are_named(client, path, body, field):
    assert errors(client.post(path, json=body))[field] == "This field is required"


def test_r_rec_1_error_shape_lists_every_field(client):
    body = client.post("/api/deals", json={}).json()
    assert {"field": "name", "message": "This field is required"} in body["detail"]
    assert {"field": "value", "message": "This field is required"} in body["detail"]


def test_r_rec_1_required_fields_cannot_be_cleared_on_update(client):
    org = f.org(client)
    assert (
        errors(client.patch(f"/api/organizations/{org['id']}", json={"name": None}))["name"]
        == "This field is required"
    )
    contact = f.contact(client)
    assert "status" in errors(client.patch(f"/api/contacts/{contact['id']}", json={"status": None}))


@pytest.mark.parametrize(
    "email", ["ada", "ada@", "ada@example", "@example.com", "ada @example.com"]
)
def test_r_rec_2_bad_email_is_refused(client, email):
    assert (
        "valid email"
        in errors(client.post("/api/contacts", json={"name": "Ada", "email": email}))["email"]
    )


def test_r_rec_2_good_or_blank_email_is_accepted(client):
    assert f.contact(client, email="ada@example.co.uk")["email"] == "ada@example.co.uk"
    assert f.contact(client, email="")["email"] is None


@pytest.mark.parametrize(
    "body,field,message",
    [
        ({"value": -1}, "value", "Must be 0 or more"),
        ({"value": 10.5}, "value", "Enter a whole number"),
        ({"value": "lots"}, "value", "Enter a whole number"),
        ({"value": 10, "probability": 101}, "probability", "Must be 100 or less"),
        ({"value": 10, "probability": -5}, "probability", "Must be 0 or more"),
        ({"value": 10, "stage": "pending"}, "stage", None),
    ],
)
def test_r_rec_3_value_and_probability_limits(client, body, field, message):
    found = errors(client.post("/api/deals", json={"name": "D", **body}))
    assert field in found
    if message:
        assert found[field] == message


def test_r_rec_3_zero_value_is_allowed(client):
    assert f.deal(client, value=0)["value"] == 0


@pytest.mark.parametrize(
    "typed,stored",
    [
        ("acme.com", "https://acme.com"),
        ("http://acme.com", "http://acme.com"),
        ("https://acme.com/x", "https://acme.com/x"),
    ],
)
def test_r_rec_4_website_gets_a_scheme(client, typed, stored):
    assert f.org(client, website=typed)["website"] == stored


def test_r_rec_5_defaults(client):
    assert f.contact(client)["status"] == "lead"
    deal = f.deal(client)
    assert deal["stage"] == "new" and deal["probability"] == 5
    proposal = f.deal(client, stage="proposal")
    assert proposal["stage"] == "proposal" and proposal["probability"] == 25


def test_activity_needs_a_contact_or_a_deal(client):
    body = {"type": "call", "description": "x", "occurred_at": "2026-11-01T10:00:00Z"}
    assert "contact_id" in errors(client.post("/api/activities", json=body))


def test_activity_cannot_lose_both_links(client):
    contact = f.contact(client)
    act = f.activity(client, contact_id=contact["id"])
    assert "contact_id" in errors(
        client.patch(f"/api/activities/{act['id']}", json={"contact_id": None})
    )


def test_links_must_exist(client):
    assert "organization_id" in errors(
        client.post("/api/contacts", json={"name": "A", "organization_id": 999})
    )
    assert "contact_id" in errors(
        client.post("/api/deals", json={"name": "D", "value": 1, "contact_id": 999})
    )
    assert "deal_id" in errors(
        client.post(
            "/api/activities",
            json={
                "type": "note",
                "description": "x",
                "occurred_at": "2026-11-01T10:00:00Z",
                "deal_id": 999,
            },
        )
    )


def test_unknown_fields_are_refused(client):
    assert "colour" in errors(
        client.post("/api/organizations", json={"name": "A", "colour": "red"})
    )
