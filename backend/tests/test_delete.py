from . import factories as f


def timeline_ids(client, kind, record_id):
    return [
        e["id"]
        for e in client.get(f"/api/{kind}/{record_id}/timeline").json()
        if e["kind"] == "activity"
    ]


def test_r_del_1_and_2_organization_delete_keeps_contacts_and_deals(client):
    org = f.org(client)
    contact = f.contact(client, organization_id=org["id"])
    f.contact(client, organization_id=org["id"])
    deal = f.deal(client, organization_id=org["id"])
    assert client.get(f"/api/organizations/{org['id']}/delete-preview").json() == {
        "contacts": 2,
        "deals": 1,
        "activities": None,
    }
    client.delete(f"/api/organizations/{org['id']}")
    assert client.get(f"/api/contacts/{contact['id']}").json()["organization_id"] is None
    assert client.get(f"/api/deals/{deal['id']}").json()["organization_id"] is None


def test_r_del_3_contact_delete_keeps_deals_and_removes_activities(client):
    contact = f.contact(client)
    deal = f.deal(client, contact_id=contact["id"])
    other_deal = f.deal(client, name="Other")
    f.activity(client, contact_id=contact["id"])
    shared = f.activity(client, contact_id=contact["id"], deal_id=other_deal["id"])
    deal_only = f.activity(client, deal_id=other_deal["id"])
    assert client.get(f"/api/contacts/{contact['id']}/delete-preview").json() == {
        "contacts": None,
        "deals": 1,
        "activities": 2,
    }
    client.delete(f"/api/contacts/{contact['id']}")
    assert client.get(f"/api/deals/{deal['id']}").json()["contact_id"] is None
    assert client.get(f"/api/activities/{shared['id']}").status_code == 404
    assert timeline_ids(client, "deals", other_deal["id"]) == [deal_only["id"]]


def test_r_del_4_deal_delete_removes_activities_and_stage_entries(client):
    contact = f.contact(client)
    deal = f.deal(client, contact_id=contact["id"])
    f.move(client, deal["id"], "qualified")
    f.activity(client, deal_id=deal["id"])
    shared = f.activity(client, deal_id=deal["id"], contact_id=contact["id"])
    contact_only = f.activity(client, contact_id=contact["id"])
    assert client.get(f"/api/deals/{deal['id']}/delete-preview").json()["activities"] == 2
    client.delete(f"/api/deals/{deal['id']}")
    assert client.get(f"/api/activities/{shared['id']}").status_code == 404
    assert timeline_ids(client, "contacts", contact["id"]) == [contact_only["id"]]
    recent = client.get("/api/dashboard").json()["recent"]
    assert recent and all(e["type"] != "stage_changed" for e in recent)


def test_r_del_5_activity_delete_removes_it_from_both_timelines(client):
    contact = f.contact(client)
    deal = f.deal(client)
    shared = f.activity(client, contact_id=contact["id"], deal_id=deal["id"])
    client.delete(f"/api/activities/{shared['id']}")
    assert timeline_ids(client, "contacts", contact["id"]) == []
    assert timeline_ids(client, "deals", deal["id"]) == []


def test_deleting_a_deal_renumbers_its_column(client):
    a, b, c = (f.deal(client, name=n) for n in "abc")
    client.delete(f"/api/deals/{b['id']}")
    column = f.column(client.get("/api/pipeline").json(), "new")
    assert [(d["id"], d["position"]) for d in column["deals"]] == [(c["id"], 0), (a["id"], 1)]
