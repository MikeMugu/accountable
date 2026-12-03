"""Every dashboard figure, computed from the data on each call (R-DASH-1 to R-DASH-9)."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import Connection, select

from ..stages import OPEN_STAGES, is_late, order
from ..tables import activities, contacts, deals
from . import timeline
from .pipeline import expected

FOLLOW_UP_DAYS = 7


def month_key(year: int, month: int) -> str:
    return f"{year:04d}-{month:02d}"


def last_months(today: date, count: int = 12) -> list[str]:
    """Month keys, oldest first, ending with today's month."""
    keys = []
    year, month = today.year, today.month
    for _ in range(count):
        keys.append(month_key(year, month))
        month -= 1
        if month == 0:
            year, month = year - 1, 12
    return list(reversed(keys))


def _months(all_deals: list[dict[str, Any]], today: date) -> list[dict[str, Any]]:
    points: dict[str, dict[str, Any]] = {
        key: {"month": key, "won_value": 0, "won_count": 0, "lost_count": 0}
        for key in last_months(today)
    }
    for deal in all_deals:
        if deal["stage"] not in ("won", "lost") or not deal["close_date"]:
            continue
        point = points.get(deal["close_date"][:7])
        if point is None:
            continue
        if deal["stage"] == "won":
            point["won_value"] += deal["value"]
            point["won_count"] += 1
        else:
            point["lost_count"] += 1
    return list(points.values())


def _funnel(all_deals: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Value of the deals whose furthest stage is this stage or later (R-DASH-4)."""
    funnel = []
    for stage in OPEN_STAGES:
        reached = [d for d in all_deals if order(d["furthest_stage"]) >= order(stage)]
        funnel.append(
            {"stage": stage, "value": sum(d["value"] for d in reached), "count": len(reached)}
        )
    return funnel


def _follow_ups(conn: Connection, today: date) -> dict[str, list[dict[str, Any]]]:
    horizon = (today + timedelta(days=FOLLOW_UP_DAYS)).isoformat()
    query = (
        select(
            activities,
            contacts.c.name.label("contact_name"),
            deals.c.name.label("deal_name"),
        )
        .select_from(
            activities.outerjoin(contacts, activities.c.contact_id == contacts.c.id).outerjoin(
                deals, activities.c.deal_id == deals.c.id
            )
        )
        .where(
            activities.c.done == 0,
            activities.c.follow_up_date.is_not(None),
            activities.c.follow_up_date <= horizon,
        )
        .order_by(activities.c.follow_up_date, activities.c.id)
    )
    overdue, upcoming = [], []
    for row in conn.execute(query).mappings():
        due = date.fromisoformat(row["follow_up_date"])
        item = {
            "id": row["id"],
            "type": row["type"],
            "description": row["description"],
            "follow_up_date": row["follow_up_date"],
            "days_overdue": max(0, (today - due).days),
            "contact": {"id": row["contact_id"], "name": row["contact_name"]}
            if row["contact_id"]
            else None,
            "deal": {"id": row["deal_id"], "name": row["deal_name"]} if row["deal_id"] else None,
        }
        (overdue if due < today else upcoming).append(item)
    return {"overdue": overdue, "upcoming": upcoming}


def build(conn: Connection, today: date) -> dict[str, Any]:
    all_deals = [dict(r) for r in conn.execute(select(deals)).mappings()]
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]
    this_month = month_key(today.year, today.month)
    first_of_month = today.replace(day=1)
    last_month_day = first_of_month - timedelta(days=1)
    last_month = month_key(last_month_day.year, last_month_day.month)
    won_in = lambda key: [
        d for d in all_deals if d["stage"] == "won" and (d["close_date"] or "")[:7] == key
    ]
    follow_ups = _follow_ups(conn, today)

    return {
        "today": today.isoformat(),
        "kpis": {
            "open_value": sum(d["value"] for d in open_deals),
            "expected_revenue": expected(open_deals),
            "open_count": len(open_deals),
            "late_count": sum(1 for d in open_deals if is_late(d["stage"], d["close_date"], today)),
            "won_value_this_month": sum(d["value"] for d in won_in(this_month)),
            "won_value_last_month": sum(d["value"] for d in won_in(last_month)),
            "won_count_this_month": len(won_in(this_month)),
            "overdue_follow_ups": len(follow_ups["overdue"]),
        },
        "months": _months(all_deals, today),
        "funnel": _funnel(all_deals),
        "pipeline": [
            {
                "stage": stage,
                "value": sum(d["value"] for d in open_deals if d["stage"] == stage),
                "expected": expected([d for d in open_deals if d["stage"] == stage]),
                "count": sum(1 for d in open_deals if d["stage"] == stage),
            }
            for stage in OPEN_STAGES
        ],
        "follow_ups": follow_ups,
        "recent": timeline.recent(conn, 10),
    }
