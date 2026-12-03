"""Every dashboard figure against a small hand-built dataset, with today pinned to 2026-11-30."""

from datetime import date

import pytest

from backend.app.services.dashboard import last_months

from . import factories as f


@pytest.fixture
def data(client):
    contact = f.contact(client)
    f.deal(client, name="Open new", value=10000)  # 5%
    f.deal(client, name="Open late", value=20000, stage="proposal", close_date="2026-11-01")  # 25%
    f.deal(client, name="Open nego", value=30000, stage="negotiation", probability=50)
    f.deal(client, name="Won this month", value=40000, stage="won", close_date="2026-11-05")
    f.deal(client, name="Won this month 2", value=5000, stage="won", close_date="2026-11-30")
    f.deal(client, name="Won last month", value=7000, stage="won", close_date="2026-10-15")
    f.deal(client, name="Won 11 months ago", value=1000, stage="won", close_date="2025-12-01")
    f.deal(client, name="Won 12 months ago", value=9999, stage="won", close_date="2025-11-30")
    f.deal(client, name="Lost in October", value=3000, stage="lost", close_date="2026-10-02")
    f.activity(
        client, contact_id=contact["id"], description="Overdue old", follow_up_date="2026-11-01"
    )
    f.activity(
        client, contact_id=contact["id"], description="Overdue new", follow_up_date="2026-11-29"
    )
    f.activity(client, contact_id=contact["id"], description="Today", follow_up_date="2026-11-30")
    f.activity(
        client, contact_id=contact["id"], description="In 7 days", follow_up_date="2026-12-07"
    )
    f.activity(
        client, contact_id=contact["id"], description="In 8 days", follow_up_date="2026-12-08"
    )
    f.activity(
        client, contact_id=contact["id"], description="Done", follow_up_date="2026-11-02", done=True
    )
    return client.get("/api/dashboard").json()


def test_r_dash_1_headline_figures(data):
    assert data["kpis"] == {
        "open_value": 60000,
        "expected_revenue": 500 + 5000 + 15000,
        "open_count": 3,
        "late_count": 1,
        "won_value_this_month": 45000,
        "won_value_last_month": 7000,
        "won_count_this_month": 2,
        "overdue_follow_ups": 2,
    }


def test_r_dash_2_3_8_twelve_months_by_close_date(data):
    months = data["months"]
    assert [m["month"] for m in months] == last_months(date(2026, 11, 30))
    assert months[0]["month"] == "2025-12" and months[-1]["month"] == "2026-11"
    by_month = {m["month"]: m for m in months}
    assert by_month["2026-11"] == {
        "month": "2026-11",
        "won_value": 45000,
        "won_count": 2,
        "lost_count": 0,
    }
    assert by_month["2026-10"] == {
        "month": "2026-10",
        "won_value": 7000,
        "won_count": 1,
        "lost_count": 1,
    }
    assert by_month["2025-12"]["won_value"] == 1000
    assert by_month["2026-05"] == {
        "month": "2026-05",
        "won_value": 0,
        "won_count": 0,
        "lost_count": 0,
    }
    assert (
        sum(m["won_value"] for m in months) == 53000
    )  # the November 2025 win is outside the range


def test_last_months_crosses_the_year():
    assert last_months(date(2026, 2, 28), 3) == ["2025-12", "2026-01", "2026-02"]


def test_r_dash_4_funnel_by_furthest_stage(client):
    a = f.deal(client, value=100)
    f.move(client, a["id"], "proposal")
    f.move(client, a["id"], "lost")  # furthest: proposal
    f.deal(client, value=10, stage="qualified")
    f.deal(client, value=1000, stage="won")  # counts as negotiation
    funnel = client.get("/api/dashboard").json()["funnel"]
    assert funnel == [
        {"stage": "new", "value": 1110, "count": 3},
        {"stage": "qualified", "value": 1110, "count": 3},
        {"stage": "proposal", "value": 1100, "count": 2},
        {"stage": "negotiation", "value": 1000, "count": 1},
    ]


def test_r_dash_5_open_pipeline_segments(data):
    assert data["pipeline"] == [
        {"stage": "new", "value": 10000, "expected": 500, "count": 1},
        {"stage": "qualified", "value": 0, "expected": 0, "count": 0},
        {"stage": "proposal", "value": 20000, "expected": 5000, "count": 1},
        {"stage": "negotiation", "value": 30000, "expected": 15000, "count": 1},
    ]


def test_r_dash_6_follow_ups(data):
    overdue = data["follow_ups"]["overdue"]
    assert [x["description"] for x in overdue] == ["Overdue old", "Overdue new"]
    assert [x["days_overdue"] for x in overdue] == [29, 1]
    assert overdue[0]["contact"]["name"] == "Ada Lovelace" and overdue[0]["deal"] is None
    assert [x["description"] for x in data["follow_ups"]["upcoming"]] == ["Today", "In 7 days"]


def test_r_dash_7_recent_activity_is_ten_newest(client):
    contact = f.contact(client)
    for day in range(1, 13):
        f.activity(
            client,
            contact_id=contact["id"],
            description=f"Day {day}",
            occurred_at=f"2026-11-{day:02d}T10:00:00Z",
        )
    deal = f.deal(client)
    f.move(client, deal["id"], "qualified")
    recent = client.get("/api/dashboard").json()["recent"]
    assert len(recent) == 10
    assert recent[0]["text"] == "Moved from New to Qualified"
    assert [r["text"] for r in recent[1:4]] == ["Day 12", "Day 11", "Day 10"]


def test_r_dash_9_figures_follow_changes(client):
    contact = f.contact(client)
    deal = f.deal(client, value=5000, contact_id=contact["id"])
    before = client.get("/api/dashboard").json()
    f.move(client, deal["id"], "won")
    f.activity(client, contact_id=contact["id"], follow_up_date="2026-12-01")
    after = client.get("/api/dashboard").json()
    assert after["kpis"]["won_value_this_month"] == before["kpis"]["won_value_this_month"] + 5000
    assert after["kpis"]["won_count_this_month"] == 1
    assert len(after["follow_ups"]["upcoming"]) == len(before["follow_ups"]["upcoming"]) + 1
