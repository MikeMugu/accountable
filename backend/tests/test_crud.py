import pytest

from . import factories as f


@pytest.mark.parametrize(
    "path", ["/api/organizations/999", "/api/contacts/999", "/api/deals/999", "/api/activities/999"]
)
def test_missing_records_are_404(client, path):
    assert client.get(path).status_code == 404
    assert client.delete(path).status_code == 404
    assert client.patch(path, json={}).status_code == 404


def test_organization_crud_and_list_fields(client):
    org = f.org(client, name="Bluefin", industry="Software", notes="Hi")
    f.contact(client, organization_id=org["id"])
    f.deal(client, organization_id=org["id"], value=1000)
    f.deal(client, organization_id=org["id"], value=500, stage="proposal")
    f.deal(client, organization_id=org["id"], value=9999, stage="won")
    row = next(r for r in client.get("/api/organizations").json() if r["id"] == org["id"])
    assert (row["contact_count"], row["open_deal_count"], row["open_value"]) == (1, 2, 1500)

    updated = f.patch(client, f"/api/organizations/{org['id']}", industry="Fintech")
    assert updated["industry"] == "Fintech" and updated["name"] == "Bluefin"
    assert client.delete(f"/api/organizations/{org['id']}").status_code == 204
    assert client.get(f"/api/organizations/{org['id']}").status_code == 404


def test_r_page_1_organization_detail_lists_contacts_and_deals(client):
    org = f.org(client)
    contact = f.contact(client, organization_id=org["id"])
    deal = f.deal(client, organization_id=org["id"], contact_id=contact["id"])
    detail = client.get(f"/api/organizations/{org['id']}").json()
    assert [c["id"] for c in detail["contacts"]] == [contact["id"]]
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]


def test_contact_crud_list_and_status_filter(client):
    org = f.org(client, name="Copperleaf")
    lead = f.contact(client, name="Lea", organization_id=org["id"])
    f.contact(client, name="Quinn", status="qualified")
    rows = client.get("/api/contacts").json()
    assert {r["name"]: r["organization_name"] for r in rows} == {"Lea": "Copperleaf", "Quinn": None}
    assert [r["name"] for r in client.get("/api/contacts?status=qualified").json()] == ["Quinn"]
    assert client.get("/api/contacts?status=vip").status_code == 422
    assert f.patch(client, f"/api/contacts/{lead['id']}", status="customer")["status"] == "customer"


def test_r_page_2_contact_detail(client):
    org = f.org(client)
    contact = f.contact(client, organization_id=org["id"])
    deal = f.deal(client, contact_id=contact["id"])
    detail = client.get(f"/api/contacts/{contact['id']}").json()
    assert detail["organization"] == {"id": org["id"], "name": "Acme"}
    assert [d["id"] for d in detail["deals"]] == [deal["id"]]


def test_deal_crud_and_list_fields(client, clock):
    org = f.org(client)
    contact = f.contact(client)
    late = f.deal(
        client,
        name="Late",
        organization_id=org["id"],
        contact_id=contact["id"],
        close_date="2026-11-29",
    )
    f.deal(client, name="On time", close_date="2026-11-30")
    rows = {r["name"]: r for r in client.get("/api/deals").json()}
    assert rows["Late"]["is_late"] and not rows["On time"]["is_late"]
    assert (
        rows["Late"]["organization_name"] == "Acme"
        and rows["Late"]["contact_name"] == "Ada Lovelace"
    )
    detail = client.get(f"/api/deals/{late['id']}").json()
    assert detail["organization"]["id"] == org["id"] and detail["contact"]["id"] == contact["id"]
    assert f.patch(client, f"/api/deals/{late['id']}", value=123)["value"] == 123


def test_activity_crud_and_done(client):
    contact = f.contact(client)
    act = f.activity(client, contact_id=contact["id"], follow_up_date="2026-12-02")
    assert act["done"] is False and act["occurred_at"] == "2026-11-20T10:00:00Z"
    assert f.patch(client, f"/api/activities/{act['id']}", done=True)["done"] is True
    assert client.delete(f"/api/activities/{act['id']}").status_code == 204


def test_activity_local_time_is_stored_as_utc(client):
    contact = f.contact(client)
    act = f.activity(client, contact_id=contact["id"], occurred_at="2026-11-20T10:00:00+02:00")
    assert act["occurred_at"] == "2026-11-20T08:00:00Z"


@pytest.mark.parametrize("kind", ["organizations", "contacts", "deals", "activities"])
def test_r_who_1_detail_responses_carry_who_and_when(client, kind):
    contact = f.contact(client)
    build = {
        "organizations": lambda: f.org(client),
        "contacts": lambda: contact,
        "deals": lambda: f.deal(client),
        "activities": lambda: f.activity(client, contact_id=contact["id"]),
    }[kind]
    record = client.get(f"/api/{kind}/{build()['id']}").json()
    assert record["created_by_name"] == record["updated_by_name"] == "Test User"
    assert record["created_at"].endswith("Z") and record["updated_at"].endswith("Z")
