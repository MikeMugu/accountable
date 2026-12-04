"""Small query helpers shared by the services."""

from typing import Any

from sqlalchemy import Connection, Table, func, insert, select

from .errors import Invalid, NotFound


def get_row(conn: Connection, table: Table, row_id: int, what: str) -> dict[str, Any]:
    row = conn.execute(select(table).where(table.c.id == row_id)).mappings().first()
    if row is None:
        raise NotFound(what)
    return dict(row)


def insert_row(conn: Connection, table: Table, values: dict[str, Any]) -> int:
    """Insert one row and return its new id."""
    return conn.execute(insert(table).values(**values).returning(table.c.id)).scalar_one()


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
