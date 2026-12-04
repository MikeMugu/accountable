from datetime import date

import pytest

from backend.app.stages import is_late, next_furthest

from . import factories as f


def stage_events(client, deal_id):
    return [
        e["text"]
        for e in client.get(f"/api/deals/{deal_id}/timeline").json()
        if e["kind"] == "event"
    ]


def contact_events(client, contact_id):
    return [
        e["text"]
        for e in client.get(f"/api/contacts/{contact_id}/timeline").json()
        if e["kind"] == "event"
    ]


def status(client, contact_id):
    return client.get(f"/api/contacts/{contact_id}").json()["status"]


@pytest.mark.parametrize("how", ["form", "board"])
def test_r_stg_1_probability_resets_on_stage_change(client, how):
    deal = f.deal(client, probability=50)
    if how == "form":
        f.patch(client, f"/api/deals/{deal['id']}", stage="negotiation")
    else:
        f.move(client, deal["id"], "negotiation")
    assert client.get(f"/api/deals/{deal['id']}").json()["probability"] == 60


def test_r_stg_1_probability_typed_in_the_same_edit_is_kept(client):
    deal = f.deal(client)
    assert (
        f.patch(client, f"/api/deals/{deal['id']}", stage="proposal", probability=40)["probability"]
        == 40
    )


def test_r_stg_2_hand_set_probability_survives_other_edits(client):
    deal = f.deal(client, stage="proposal")
    f.patch(client, f"/api/deals/{deal['id']}", probability=42)
    assert f.patch(client, f"/api/deals/{deal['id']}", name="Renamed", value=5)["probability"] == 42
    assert (
        f.patch(client, f"/api/deals/{deal['id']}", stage="proposal", probability=42)["probability"]
        == 42
    )


def test_r_stg_3_stage_change_entry(client):
    deal = f.deal(client, stage="proposal")
    f.move(client, deal["id"], "negotiation")
    f.patch(client, f"/api/deals/{deal['id']}", stage="lost")
    assert stage_events(client, deal["id"]) == [
        "Moved from Negotiation to Lost",
        "Moved from Proposal to Negotiation",
    ]
    recent = client.get("/api/dashboard").json()["recent"]
    assert (
        recent[0]["text"] == "Moved from Negotiation to Lost"
        and recent[0]["deal"]["id"] == deal["id"]
    )


def test_r_stg_3_no_entry_when_stage_is_unchanged(client):
    deal = f.deal(client)
    f.patch(client, f"/api/deals/{deal['id']}", stage="new", name="x")
    f.move(client, deal["id"], "new", 0)
    assert stage_events(client, deal["id"]) == []


def test_r_stg_4_won_makes_the_contact_a_customer(client):
    contact = f.contact(client, status="qualified")
    deal = f.deal(client, name="Acme renewal", contact_id=contact["id"])
    f.move(client, deal["id"], "won")
    assert status(client, contact["id"]) == "customer"
    assert contact_events(client, contact["id"]) == ["Became a customer (deal: Acme renewal)"]


def test_r_stg_4_no_entry_when_already_a_customer(client):
    contact = f.contact(client, status="customer")
    deal = f.deal(client, contact_id=contact["id"])
    f.move(client, deal["id"], "won")
    assert contact_events(client, contact["id"]) == []


def test_r_stg_4_creating_a_won_deal_promotes_too(client):
    contact = f.contact(client)
    f.deal(client, contact_id=contact["id"], stage="won")
    assert status(client, contact["id"]) == "customer"


@pytest.mark.parametrize(
    "close_date,expected",
    [(None, "2026-11-30"), ("2026-12-15", "2026-11-30"), ("2026-10-01", "2026-10-01")],
)
@pytest.mark.parametrize("stage", ["won", "lost"])
def test_r_stg_5_close_date_set_on_close(client, close_date, expected, stage):
    deal = f.deal(client, close_date=close_date)
    f.move(client, deal["id"], stage)
    assert client.get(f"/api/deals/{deal['id']}").json()["close_date"] == expected


def test_r_stg_5_close_date_can_be_edited_afterwards(client):
    deal = f.deal(client)
    f.move(client, deal["id"], "won")
    assert (
        f.patch(client, f"/api/deals/{deal['id']}", close_date="2026-11-02")["close_date"]
        == "2026-11-02"
    )


def test_r_stg_6_is_late_boundaries():
    today = date(2026, 11, 30)
    assert is_late("proposal", "2026-11-29", today)
    assert not is_late("proposal", "2026-11-30", today)
    assert not is_late("proposal", "2026-12-01", today)
    assert not is_late("proposal", None, today)
    assert not is_late("won", "2026-01-01", today)
    assert not is_late("lost", "2026-01-01", today)


def test_r_stg_6_late_follows_the_clock(client, clock):
    deal = f.deal(client, close_date="2026-11-30")
    assert client.get(f"/api/deals/{deal['id']}").json()["is_late"] is False
    clock.today = date(2026, 12, 1)
    assert client.get(f"/api/deals/{deal['id']}").json()["is_late"] is True


def test_r_stg_7_leaving_won_reverts_the_contact(client):
    contact = f.contact(client, status="qualified")
    deal = f.deal(client, name="Acme renewal", contact_id=contact["id"], stage="negotiation")
    f.move(client, deal["id"], "won")
    f.move(client, deal["id"], "negotiation")
    assert status(client, contact["id"]) == "qualified"
    assert (
        contact_events(client, contact["id"])[0]
        == "No longer a customer (deal reopened: Acme renewal)"
    )
    after = client.get(f"/api/deals/{deal['id']}").json()
    assert after["close_date"] == "2026-11-30" and after["furthest_stage"] == "negotiation"


def test_r_stg_7_moving_won_to_lost_also_reverts(client):
    contact = f.contact(client)
    deal = f.deal(client, contact_id=contact["id"])
    f.move(client, deal["id"], "won")
    f.patch(client, f"/api/deals/{deal['id']}", stage="lost")
    assert status(client, contact["id"]) == "lead"


def test_r_stg_7_kept_when_another_win_exists(client):
    contact = f.contact(client)
    first = f.deal(client, contact_id=contact["id"])
    second = f.deal(client, contact_id=contact["id"], name="Second")
    f.move(client, first["id"], "won")
    f.move(client, second["id"], "won")
    f.move(client, first["id"], "proposal")
    assert status(client, contact["id"]) == "customer"


def test_r_stg_7_kept_when_the_win_did_not_change_the_status(client):
    contact = f.contact(client, status="customer")
    deal = f.deal(client, contact_id=contact["id"])
    f.move(client, deal["id"], "won")
    f.move(client, deal["id"], "new")
    assert status(client, contact["id"]) == "customer"


def test_r_stg_7_not_reverted_when_status_was_changed_since(client):
    contact = f.contact(client)
    deal = f.deal(client, contact_id=contact["id"])
    f.move(client, deal["id"], "won")
    f.patch(client, f"/api/contacts/{contact['id']}", status="qualified")
    f.move(client, deal["id"], "new")
    assert status(client, contact["id"]) == "qualified"
    assert not any(t.startswith("No longer") for t in contact_events(client, contact["id"]))


def test_r_stg_7_win_revert_win_and_revert_again(client):
    contact = f.contact(client)
    deal = f.deal(client, contact_id=contact["id"])
    f.move(client, deal["id"], "won")
    f.move(client, deal["id"], "new")
    f.patch(client, f"/api/contacts/{contact['id']}", status="customer")  # made a customer by hand
    f.move(client, deal["id"], "won")  # no promotion entry, they already are one
    f.move(client, deal["id"], "new")
    assert status(client, contact["id"]) == "customer"
    f.patch(client, f"/api/contacts/{contact['id']}", status="qualified")
    f.move(client, deal["id"], "won")
    f.move(client, deal["id"], "new")
    assert status(client, contact["id"]) == "qualified"


def test_furthest_stage_only_moves_forward(client):
    deal = f.deal(client)
    f.move(client, deal["id"], "proposal")
    f.move(client, deal["id"], "qualified")
    assert client.get(f"/api/deals/{deal['id']}").json()["furthest_stage"] == "proposal"
    f.move(client, deal["id"], "lost")
    assert client.get(f"/api/deals/{deal['id']}").json()["furthest_stage"] == "proposal"
    f.move(client, deal["id"], "won")
    assert client.get(f"/api/deals/{deal['id']}").json()["furthest_stage"] == "negotiation"


@pytest.mark.parametrize(
    "current,new,expected",
    [
        ("new", "proposal", "proposal"),
        ("proposal", "new", "proposal"),
        ("qualified", "won", "negotiation"),
        ("qualified", "lost", "qualified"),
    ],
)
def test_next_furthest(current, new, expected):
    assert next_furthest(current, new) == expected
