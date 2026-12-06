"""Who added each record and who last changed it, and when (R-WHO-1, R-WHO-4)."""

import pytest
from sqlalchemy import select, update

from backend.app.services.users import SECOND_USER, TEST_USER
from backend.app.tables import deals

from . import factories as f

OLD = "2026-01-01T00:00:00Z"


def _set_updated_at(engine, deal_ids: list[int]) -> None:
    """Backdate the deals, so a change to updated_at would show."""
    with engine.begin() as conn:
        conn.execute(update(deals).where(deals.c.id.in_(deal_ids)).values(updated_at=OLD))


def _who(engine, deal_id: int) -> tuple[str, str]:
    with engine.connect() as conn:
        row = conn.execute(
            select(deals.c.updated_by, deals.c.updated_at).where(deals.c.id == deal_id)
        ).one()
    return row.updated_by, row.updated_at


RECORDS = [
    ("organizations", f.org, {"name": "Renamed"}),
    ("contacts", f.contact, {"name": "Renamed"}),
    ("deals", f.deal, {"name": "Renamed"}),
]


@pytest.mark.parametrize("path,build,changes", RECORDS, ids=[r[0] for r in RECORDS])
def test_r_who_1_create_and_change_record_who_and_when(client, signed_in, path, build, changes):
    record = build(client)
    assert record["created_by_name"] == record["updated_by_name"] == "Test User"
    assert record["created_at"] == record["updated_at"]

    signed_in.person = SECOND_USER
    changed = f.patch(client, f"/api/{path}/{record['id']}", **changes)
    assert changed["created_by_name"] == "Test User"
    assert changed["updated_by_name"] == "Second User"
    assert changed["created_at"] == record["created_at"]
    assert changed["updated_at"] >= record["updated_at"]


def test_r_who_1_activities_and_their_timeline_entries(client, signed_in):
    contact = f.contact(client)
    activity = f.activity(client, contact_id=contact["id"])
    assert activity["created_by_name"] == activity["updated_by_name"] == "Test User"

    signed_in.person = SECOND_USER
    edited = f.patch(client, f"/api/activities/{activity['id']}", description="Changed")
    assert (edited["created_by_name"], edited["updated_by_name"]) == ("Test User", "Second User")

    [entry] = client.get(f"/api/contacts/{contact['id']}/timeline").json()
    assert entry["created_by_name"] == "Test User"
    assert entry["updated_by_name"] == "Second User"
    assert entry["created_at"] == activity["created_at"]


def test_r_who_4_marking_done_is_a_change(client, signed_in):
    activity = f.activity(client, contact_id=f.contact(client)["id"], follow_up_date="2026-12-01")
    signed_in.person = SECOND_USER
    done = f.patch(client, f"/api/activities/{activity['id']}", done=True)
    assert done["updated_by_name"] == "Second User"


def test_r_who_4_system_entries_record_no_person(client):
    deal = f.deal(client)
    f.move(client, deal["id"], "qualified")
    [entry] = client.get(f"/api/deals/{deal['id']}/timeline").json()
    assert entry["kind"] == "event"
    assert entry["created_by_name"] is None


def test_r_who_4_a_move_changes_only_the_dragged_deal(client, signed_in, engine):
    ids = [f.deal(client, name=f"Deal {i}")["id"] for i in range(3)]
    other = f.deal(client, name="Other column", stage="qualified")["id"]
    _set_updated_at(engine, [*ids, other])

    signed_in.person = SECOND_USER
    f.move(client, ids[0], "qualified", 0)  # across columns: both columns renumber
    f.move(client, ids[1], "new", 1)  # within a column: the rest shift

    for moved in ids[:2]:
        person, when = _who(engine, moved)
        assert person == SECOND_USER.id
        assert when > OLD
    for still in (ids[2], other):
        assert _who(engine, still) == (TEST_USER.id, OLD)


def test_r_who_4_a_stage_change_in_the_form_leaves_the_other_cards(client, signed_in, engine):
    first, second = f.deal(client)["id"], f.deal(client, name="B")["id"]
    _set_updated_at(engine, [first, second])
    signed_in.person = SECOND_USER
    f.patch(client, f"/api/deals/{first}", stage="proposal")
    assert _who(engine, first)[0] == SECOND_USER.id
    assert _who(engine, second) == (TEST_USER.id, OLD)


def test_r_who_4_a_win_and_a_reopen_give_the_contact_change_to_the_mover(client, signed_in):
    contact = f.contact(client)
    deal = f.deal(client, contact_id=contact["id"])

    signed_in.person = SECOND_USER
    f.move(client, deal["id"], "won")
    won = client.get(f"/api/contacts/{contact['id']}").json()
    assert (won["status"], won["updated_by_name"]) == ("customer", "Second User")

    signed_in.person = TEST_USER
    f.move(client, deal["id"], "negotiation")
    reopened = client.get(f"/api/contacts/{contact['id']}").json()
    assert (reopened["status"], reopened["updated_by_name"]) == ("lead", "Test User")


def test_r_who_4_a_deal_created_as_won_promotes_its_contact_as_the_creator(client, signed_in):
    signed_in.person = SECOND_USER
    contact = f.contact(client)
    signed_in.person = TEST_USER
    f.deal(client, contact_id=contact["id"], stage="won")
    promoted = client.get(f"/api/contacts/{contact['id']}").json()
    assert (promoted["status"], promoted["updated_by_name"]) == ("customer", "Test User")
