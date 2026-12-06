"""Deals: queries and every rule about stages (R-STG-1 to R-STG-7, R-PIPE-3, R-PIPE-4)."""

from datetime import date, timedelta
from typing import Any

from sqlalchemy import Connection, Select, and_, delete, func, insert, or_, select, update

from .. import schemas
from ..stages import CLOSED_STAGES, DEFAULT_PROBABILITY, is_late, next_furthest
from ..tables import activities, contacts, deals, events, now_iso, organizations
from .common import count, ensure_exists, get_row, insert_row, ref, update_row, who_columns

CLOSED_WINDOW_DAYS = 90

# Renumbering isn't a change to the cards that shift: their updated_at stays as it was (R-WHO-4).
KEEP_UPDATED_AT = {"updated_at": deals.c.updated_at}


def closed_window_start(today: date) -> str:
    return (today - timedelta(days=CLOSED_WINDOW_DAYS)).isoformat()


def visible_on_board(today: date) -> Any:
    """Open deals, plus Won and Lost deals closed in the last 90 days (R-PIPE-1)."""
    return or_(
        deals.c.stage.not_in(CLOSED_STAGES),
        and_(deals.c.close_date.is_not(None), deals.c.close_date >= closed_window_start(today)),
    )


def row_select(with_who: bool = False) -> Select:
    joined = deals.outerjoin(
        organizations, deals.c.organization_id == organizations.c.id
    ).outerjoin(contacts, deals.c.contact_id == contacts.c.id)
    names: list[Any] = []
    if with_who:
        joined, names = who_columns(deals, joined)
    return select(
        deals,
        organizations.c.name.label("organization_name"),
        contacts.c.name.label("contact_name"),
        *names,
    ).select_from(joined)


def to_row(row: Any, today: date) -> dict[str, Any]:
    data = dict(row)
    data["is_late"] = is_late(data["stage"], data["close_date"], today)
    return data


def list_rows(
    conn: Connection, today: date, *where: Any, order_by: Any = None
) -> list[dict[str, Any]]:
    query = (
        row_select()
        .where(*where)
        .order_by(*(order_by if order_by is not None else [func.lower(deals.c.name), deals.c.id]))
    )
    return [to_row(r, today) for r in conn.execute(query).mappings()]


def list_all(conn: Connection, today: date) -> list[dict[str, Any]]:
    return list_rows(conn, today)


def get(conn: Connection, deal_id: int, today: date) -> dict[str, Any]:
    get_row(conn, deals, deal_id, "Deal")
    query = row_select(with_who=True).where(deals.c.id == deal_id)
    data = to_row(conn.execute(query).mappings().one(), today)
    data["organization"] = ref(conn, organizations, data["organization_id"])
    data["contact"] = ref(conn, contacts, data["contact_id"])
    return data


def _check_links(conn: Connection, values: dict[str, Any]) -> None:
    ensure_exists(
        conn,
        organizations,
        values.get("organization_id"),
        "organization_id",
        "Choose an existing organization",
    )
    ensure_exists(
        conn, contacts, values.get("contact_id"), "contact_id", "Choose an existing contact"
    )


def _close_date_on_close(stage: str, close_date: str | None, today: date) -> str | None:
    """Won or Lost with no close date, or one in the future, closes today (R-STG-5)."""
    if stage in CLOSED_STAGES and (close_date is None or close_date > today.isoformat()):
        return today.isoformat()
    return close_date


def _make_room_at_top(conn: Connection, stage: str) -> None:
    conn.execute(
        update(deals)
        .where(deals.c.stage == stage)
        .values(position=deals.c.position + 1, **KEEP_UPDATED_AT)
    )


def renumber(conn: Connection, stage: str) -> None:
    ids = conn.execute(
        select(deals.c.id).where(deals.c.stage == stage).order_by(deals.c.position, deals.c.id)
    ).scalars()
    _write_order(conn, list(ids))


def _write_order(conn: Connection, ids: list[int]) -> None:
    for position, deal_id in enumerate(ids):
        conn.execute(
            update(deals).where(deals.c.id == deal_id).values(position=position, **KEEP_UPDATED_AT)
        )


def create(conn: Connection, data: schemas.DealCreate, today: date, user_id: str) -> dict[str, Any]:
    values = data.model_dump()
    _check_links(conn, values)
    stage = values["stage"]
    close_date = values["close_date"].isoformat() if values["close_date"] else None
    if values["probability"] is None:
        values["probability"] = DEFAULT_PROBABILITY[stage]
    values["close_date"] = _close_date_on_close(stage, close_date, today)
    values["furthest_stage"] = next_furthest("new", stage)
    _make_room_at_top(conn, stage)
    values["position"] = 0
    deal_id = insert_row(conn, deals, values, user_id)
    if stage == "won":
        _promote_contact(conn, deal_id, values["contact_id"], user_id)
    return get(conn, deal_id, today)


def update_deal(
    conn: Connection, deal_id: int, data: schemas.DealUpdate, today: date, user_id: str
) -> dict[str, Any]:
    before = get_row(conn, deals, deal_id, "Deal")
    changes = data.model_dump(exclude_unset=True)
    _check_links(conn, changes)
    if "close_date" in changes:
        changes["close_date"] = changes["close_date"].isoformat() if changes["close_date"] else None
    new_stage = changes.get("stage", before["stage"])
    stage_changed = new_stage != before["stage"]
    if stage_changed:
        # R-STG-1: the new stage's probability, unless a different one was typed in this same edit.
        if changes.get("probability", before["probability"]) == before["probability"]:
            changes["probability"] = DEFAULT_PROBABILITY[new_stage]
        _make_room_at_top(conn, new_stage)
        changes["position"] = 0
    if changes:
        update_row(conn, deals, deal_id, changes, user_id)
    if stage_changed:
        renumber(conn, before["stage"])
        _after_stage_change(conn, deal_id, before["stage"], new_stage, today, user_id)
    return get(conn, deal_id, today)


def move(
    conn: Connection, deal_id: int, stage: str, position: int, today: date, user_id: str
) -> None:
    """Put a deal at a place in a board column (R-PIPE-3, R-PIPE-4).

    The position counts the cards shown in the column. Won and Lost deals hidden by the
    90-day window keep their order after the shown ones. Only the dragged deal counts as
    changed (R-WHO-4).
    """
    before = get_row(conn, deals, deal_id, "Deal")
    old_stage = before["stage"]
    in_column = select(deals.c.id).where(deals.c.stage == stage, deals.c.id != deal_id)
    order = (deals.c.position, deals.c.id)
    shown = list(conn.execute(in_column.where(visible_on_board(today)).order_by(*order)).scalars())
    hidden = list(
        conn.execute(in_column.where(~visible_on_board(today)).order_by(*order)).scalars()
    )
    shown.insert(min(position, len(shown)), deal_id)

    changes = {"stage": stage, "probability": DEFAULT_PROBABILITY[stage]}
    update_row(conn, deals, deal_id, changes if stage != old_stage else {}, user_id)
    _write_order(conn, shown + hidden)
    if stage != old_stage:
        renumber(conn, old_stage)
        _after_stage_change(conn, deal_id, old_stage, stage, today, user_id)


def _after_stage_change(
    conn: Connection, deal_id: int, old: str, new: str, today: date, user_id: str
) -> None:
    deal = get_row(conn, deals, deal_id, "Deal")
    conn.execute(
        insert(events).values(
            kind="stage_changed",
            occurred_at=now_iso(),
            from_stage=old,
            to_stage=new,
            deal_id=deal_id,
        )
    )
    conn.execute(
        update(deals)
        .where(deals.c.id == deal_id)
        .values(
            furthest_stage=next_furthest(deal["furthest_stage"], new),
            close_date=_close_date_on_close(new, deal["close_date"], today),
        )
    )
    if new == "won":
        _promote_contact(conn, deal_id, deal["contact_id"], user_id)
    elif old == "won":
        _revert_contact(conn, deal_id, deal["contact_id"], user_id)


def _promote_contact(conn: Connection, deal_id: int, contact_id: int | None, user_id: str) -> None:
    """A win makes the main contact a customer (R-STG-4), a change by whoever won the deal."""
    if contact_id is None:
        return
    contact = get_row(conn, contacts, contact_id, "Contact")
    if contact["status"] == "customer":
        return
    conn.execute(
        insert(events).values(
            kind="became_customer",
            occurred_at=now_iso(),
            previous_status=contact["status"],
            contact_id=contact_id,
            deal_id=deal_id,
        )
    )
    update_row(conn, contacts, contact_id, {"status": "customer"}, user_id)


def _revert_contact(conn: Connection, deal_id: int, contact_id: int | None, user_id: str) -> None:
    """Undo a promotion when the deal leaves Won (R-STG-7), a change by whoever moved it."""
    if contact_id is None:
        return
    last = (
        conn.execute(
            select(events)
            .where(
                events.c.deal_id == deal_id,
                events.c.contact_id == contact_id,
                events.c.kind.in_(["became_customer", "customer_reverted"]),
            )
            .order_by(events.c.id.desc())
            .limit(1)
        )
        .mappings()
        .first()
    )
    if last is None or last["kind"] != "became_customer":
        return
    contact = get_row(conn, contacts, contact_id, "Contact")
    if contact["status"] != "customer":
        return
    other_wins = count(
        conn, deals, deals.c.contact_id == contact_id, deals.c.stage == "won", deals.c.id != deal_id
    )
    if other_wins:
        return
    update_row(conn, contacts, contact_id, {"status": last["previous_status"]}, user_id)
    conn.execute(
        insert(events).values(
            kind="customer_reverted", occurred_at=now_iso(), contact_id=contact_id, deal_id=deal_id
        )
    )


def delete_preview(conn: Connection, deal_id: int) -> dict[str, int]:
    get_row(conn, deals, deal_id, "Deal")
    return {"activities": count(conn, activities, activities.c.deal_id == deal_id)}


def delete_deal(conn: Connection, deal_id: int) -> None:
    deal = get_row(conn, deals, deal_id, "Deal")
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    renumber(conn, deal["stage"])
