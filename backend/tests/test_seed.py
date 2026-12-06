"""The sample data has every case the app needs, on any day it runs (R-SEED-1 to R-SEED-7)."""

from datetime import date, timedelta

import pytest
from sqlalchemy import select

from backend.app.db import create_schema, make_engine
from backend.app.seed import NotSQLite, reset_and_seed, reset_database, start_of_day_utc
from backend.app.stages import is_late, order
from backend.app.tables import activities, contacts, deals, events, organizations, users

DATES = [
    date(2026, 11, 30),
    date(2026, 3, 1),
    date(2026, 1, 31),
    date(2026, 12, 31),
    date(2027, 2, 28),
]


def load(engine, today):
    reset_and_seed(engine, today)
    with engine.connect() as conn:
        return {
            name: [dict(r) for r in conn.execute(select(table).order_by(table.c.id)).mappings()]
            for name, table in [
                ("organizations", organizations),
                ("contacts", contacts),
                ("deals", deals),
                ("activities", activities),
                ("events", events),
                ("users", users),
            ]
        }


@pytest.fixture(params=DATES, ids=str)
def seeded(request, engine):
    return request.param, load(engine, request.param)


def test_r_seed_1_counts(seeded):
    _, data = seeded
    assert 12 <= len(data["organizations"]) <= 18
    assert len({o["industry"] for o in data["organizations"]}) >= 6
    assert 35 <= len(data["contacts"]) <= 45
    assert len(data["deals"]) == 30
    assert 70 <= len(data["activities"]) <= 90


def test_r_seed_2_every_status_and_stage_and_late_deals(seeded):
    today, data = seeded
    assert {c["status"] for c in data["contacts"]} == {"lead", "qualified", "customer"}
    assert {d["stage"] for d in data["deals"]} == {
        "new",
        "qualified",
        "proposal",
        "negotiation",
        "won",
        "lost",
    }
    late = [d for d in data["deals"] if is_late(d["stage"], d["close_date"], today)]
    assert 3 <= len(late) <= 4
    future = [
        d
        for d in data["deals"]
        if d["stage"] in ("new", "qualified", "proposal", "negotiation")
        and d["close_date"] > today.isoformat()
    ]
    assert len({d["close_date"][:7] for d in future}) >= 3


def test_r_seed_2_won_and_lost_spread_over_the_past_year(seeded):
    today, data = seeded
    closed = [d for d in data["deals"] if d["stage"] in ("won", "lost")]
    year_ago = (today - timedelta(days=365)).isoformat()
    assert all(year_ago < d["close_date"] <= today.isoformat() for d in closed)
    assert len({d["close_date"][:7] for d in closed if d["stage"] == "won"}) >= 6
    this_month = today.isoformat()[:7]
    last_month = (today.replace(day=1) - timedelta(days=1)).isoformat()[:7]
    won_months = {d["close_date"][:7] for d in closed if d["stage"] == "won"}
    assert this_month in won_months and last_month in won_months


def test_r_seed_3_closed_deals_inside_and_outside_90_days(seeded):
    today, data = seeded
    cutoff = (today - timedelta(days=90)).isoformat()
    for stage in ("won", "lost"):
        dates = [d["close_date"] for d in data["deals"] if d["stage"] == stage]
        assert any(x >= cutoff for x in dates) and any(x < cutoff for x in dates)


def test_r_seed_3_events_match_each_deal(seeded):
    _, data = seeded
    for deal in data["deals"]:
        chain = sorted(
            (
                e
                for e in data["events"]
                if e["deal_id"] == deal["id"] and e["kind"] == "stage_changed"
            ),
            key=lambda e: (e["occurred_at"], e["id"]),
        )
        stage = "new"
        for event in chain:
            assert event["from_stage"] == stage
            stage = event["to_stage"]
        assert stage == deal["stage"]
        reached = [e["to_stage"] for e in chain if e["to_stage"] not in ("won", "lost")] or ["new"]
        expected = "negotiation" if deal["stage"] == "won" else max(reached, key=order)
        assert deal["furthest_stage"] == expected


def test_r_seed_3_winners_contacts_are_customers(seeded):
    _, data = seeded
    status = {c["id"]: c["status"] for c in data["contacts"]}
    winners = {d["contact_id"] for d in data["deals"] if d["stage"] == "won"}
    assert winners and all(status[c] == "customer" for c in winners)
    promoted = {e["contact_id"] for e in data["events"] if e["kind"] == "became_customer"}
    assert promoted <= winners


def test_r_seed_4_follow_ups(seeded):
    today, data = seeded
    open_follow_ups = [a for a in data["activities"] if a["follow_up_date"] and not a["done"]]
    assert any(a["follow_up_date"] < today.isoformat() for a in open_follow_ups)
    week = (today + timedelta(days=7)).isoformat()
    assert any(today.isoformat() <= a["follow_up_date"] <= week for a in open_follow_ups)
    assert any(a["done"] for a in data["activities"])
    assert all(a["occurred_at"][:10] <= today.isoformat() for a in data["activities"])


def test_r_seed_5_same_data_every_time(engine, tmp_path):
    other = make_engine(f"sqlite:///{(tmp_path / 'other.db').as_posix()}")
    create_schema(other)
    assert load(engine, DATES[0]) == load(other, DATES[0])
    other.dispose()


def test_r_seed_5_timestamps_follow_the_seed_date_not_the_clock(seeded):
    today, data = seeded
    for name, rows in data.items():
        for row in rows:
            assert row["created_at"][:10] <= today.isoformat(), (name, row["id"])
            assert row["updated_at"][:10] <= today.isoformat(), (name, row["id"])


def test_r_seed_5_nothing_is_later_than_the_start_of_the_seed_day(seeded):
    # A seeded time later in the day could still be ahead of the clock, and would show as
    # "just now" above what the user really did.
    today, data = seeded
    start = start_of_day_utc(today)
    for name in ("activities", "events"):
        for row in data[name]:
            assert row["occurred_at"] <= start, (name, row["id"], row["occurred_at"])


def test_r_seed_6_some_records_without_an_organization(seeded):
    _, data = seeded
    assert any(c["organization_id"] is None for c in data["contacts"])
    assert any(d["organization_id"] is None for d in data["deals"])


def test_positions_are_numbered_per_column(seeded):
    _, data = seeded
    for stage in {d["stage"] for d in data["deals"]}:
        assert sorted(d["position"] for d in data["deals"] if d["stage"] == stage) == list(
            range(sum(1 for d in data["deals"] if d["stage"] == stage))
        )


def test_r_seed_7_every_record_is_by_sample_data(seeded):
    _, data = seeded
    assert [(u["id"], u["name"], u["email"]) for u in data["users"]] == [
        ("sample-data", "Sample data", None)
    ]
    for name in ("organizations", "contacts", "deals", "activities"):
        for row in data[name]:
            assert (row["created_by"], row["updated_by"]) == ("sample-data", "sample-data")


def test_r_run_4_reset_refuses_a_postgres_address():
    with pytest.raises(NotSQLite):
        reset_database("postgresql+psycopg://user:secret@db.example.com:5432/postgres", DATES[0])
