"""Search organizations, contacts and deals by name (R-SRCH-1 to R-SRCH-3).

`lower(name) LIKE lower(:q)` works the same on SQLite and Postgres for the letters A to Z.
"""

from typing import Any

from sqlalchemy import Connection, Select, Table, case, func, literal, select

from ..tables import contacts, deals, organizations

PER_TYPE = 5
ESCAPE = "\\"


def _escape_like(text: str) -> str:
    """Make `%`, `_` and the escape character match themselves."""
    for char in (ESCAPE, "%", "_"):
        text = text.replace(char, ESCAPE + char)
    return text


def _matching(query: Select, table: Table, text: str) -> Select:
    """Names containing the text, those starting with it first, then alphabetical."""
    name = func.lower(table.c.name)
    escaped = _escape_like(text)
    contains = name.like(func.lower(literal(f"%{escaped}%")), escape=ESCAPE)
    starts = name.like(func.lower(literal(f"{escaped}%")), escape=ESCAPE)
    return (
        query.where(contains).order_by(case((starts, 0), else_=1), name, table.c.id).limit(PER_TYPE)
    )


def _rows(conn: Connection, query: Select) -> list[dict[str, Any]]:
    return [dict(r) for r in conn.execute(query).mappings()]


def search(conn: Connection, q: str) -> dict[str, list[dict[str, Any]]]:
    text = q.strip()
    if not text:
        return {"organizations": [], "contacts": [], "deals": []}
    org_query = select(organizations.c.id, organizations.c.name, organizations.c.industry)
    contact_query = select(
        contacts.c.id, contacts.c.name, organizations.c.name.label("organization_name")
    ).select_from(
        contacts.outerjoin(organizations, contacts.c.organization_id == organizations.c.id)
    )
    deal_query = select(
        deals.c.id,
        deals.c.name,
        deals.c.stage,
        organizations.c.name.label("organization_name"),
    ).select_from(deals.outerjoin(organizations, deals.c.organization_id == organizations.c.id))
    return {
        "organizations": _rows(conn, _matching(org_query, organizations, text)),
        "contacts": _rows(conn, _matching(contact_query, contacts, text)),
        "deals": _rows(conn, _matching(deal_query, deals, text)),
    }
