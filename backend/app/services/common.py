"""Small query helpers shared by the services."""

from typing import Any

from sqlalchemy import Connection, FromClause, Table, func, insert, select, update

from ..tables import users
from .errors import Invalid, NotFound


def get_row(conn: Connection, table: Table, row_id: int, what: str) -> dict[str, Any]:
    row = conn.execute(select(table).where(table.c.id == row_id)).mappings().first()
    if row is None:
        raise NotFound(what)
    return dict(row)


def insert_row(conn: Connection, table: Table, values: dict[str, Any], user_id: str) -> int:
    """Insert one row, added and last changed by the person, and return its new id (R-WHO-1)."""
    who = {"created_by": user_id, "updated_by": user_id}
    return conn.execute(insert(table).values(**values, **who).returning(table.c.id)).scalar_one()


def update_row(
    conn: Connection, table: Table, row_id: int, changes: dict[str, Any], user_id: str
) -> None:
    """A change to a record: the person and the clock are recorded with it (R-WHO-4)."""
    conn.execute(update(table).where(table.c.id == row_id).values(**changes, updated_by=user_id))


def who_columns(table: Table, joined: FromClause) -> tuple[FromClause, list[Any]]:
    """Join the people who added and last changed each row, for their names."""
    creator, updater = users.alias("creator"), users.alias("updater")
    joined = joined.join(creator, table.c.created_by == creator.c.id).join(
        updater, table.c.updated_by == updater.c.id
    )
    return joined, [
        creator.c.name.label("created_by_name"),
        updater.c.name.label("updated_by_name"),
    ]


def get_row_with_who(conn: Connection, table: Table, row_id: int, what: str) -> dict[str, Any]:
    joined, names = who_columns(table, table)
    row = (
        conn.execute(select(table, *names).select_from(joined).where(table.c.id == row_id))
        .mappings()
        .first()
    )
    if row is None:
        raise NotFound(what)
    return dict(row)


def ensure_exists(
    conn: Connection, table: Table, row_id: int | None, field: str, message: str
) -> None:
    if row_id is None:
        return
    found = conn.execute(select(func.count()).where(table.c.id == row_id)).scalar_one()
    if not found:
        raise Invalid(field, message)


def ref(conn: Connection, table: Table, row_id: int | None) -> dict[str, Any] | None:
    if row_id is None:
        return None
    row = (
        conn.execute(select(table.c.id, table.c.name).where(table.c.id == row_id))
        .mappings()
        .first()
    )
    return dict(row) if row else None


def count(conn: Connection, table: Table, *where: Any) -> int:
    return conn.execute(select(func.count()).select_from(table).where(*where)).scalar_one()
