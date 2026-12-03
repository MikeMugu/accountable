from datetime import date

from . import factories as f


def test_r_act_2_activities_and_events_newest_first(client):
    contact = f.contact(client)
    deal = f.deal(client, contact_id=contact["id"])
    f.activity(client, deal_id=deal["id"], description="Older", occurred_at="2026-11-01T09:00:00Z")
    f.activity(client, deal_id=deal["id"], description="Newer", occurred_at="2026-11-10T09:00:00Z")
    f.move(client, deal["id"], "qualified")  # now, so newest
    texts = [e["text"] for e in client.get(f"/api/deals/{deal['id']}/timeline").json()]
    assert texts == ["Moved from New to Qualified", "Newer", "Older"]


def test_r_act_3_activity_linked_to_both_shows_in_both(client):
    contact = f.contact(client)
    deal = f.deal(client)
    shared = f.activity(client, contact_id=contact["id"], deal_id=deal["id"])
    for path in (f"/api/contacts/{contact['id']}/timeline", f"/api/deals/{deal['id']}/timeline"):
        entry = client.get(path).json()[0]
        assert entry["id"] == shared["id"]
        assert entry["contact"]["id"] == contact["id"] and entry["deal"]["id"] == deal["id"]


def test_r_act_5_follow_up_overdue_versus_upcoming_at_day_boundary(client, clock):
    contact = f.contact(client)
    f.activity(
        client, contact_id=contact["id"], description="Due yesterday", follow_up_date="2026-11-29"
    )
    f.activity(
        client, contact_id=contact["id"], description="Due today", follow_up_date="2026-11-30"
    )
    follow_ups = client.get("/api/dashboard").json()["follow_ups"]
    assert [x["description"] for x in follow_ups["overdue"]] == ["Due yesterday"]
    assert [x["description"] for x in follow_ups["upcoming"]] == ["Due today"]
    clock.today = date(2026, 12, 1)
    follow_ups = client.get("/api/dashboard").json()["follow_ups"]
    assert [x["description"] for x in follow_ups["overdue"]] == ["Due yesterday", "Due today"]


def test_timeline_of_missing_record_is_404(client):
    assert client.get("/api/contacts/9/timeline").status_code == 404
    assert client.get("/api/deals/9/timeline").status_code == 404
