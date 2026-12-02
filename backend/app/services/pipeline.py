"""The pipeline board: columns, cards and totals (R-PIPE-1, R-PIPE-5)."""

from datetime import date
from typing import Any

from sqlalchemy import Connection

from ..stages import LABELS, STAGES, is_open
from ..tables import deals
from .deals import CLOSED_WINDOW_DAYS, list_rows, visible_on_board


def expected(rows: list[dict[str, Any]]) -> int:
    return round(sum(r["value"] * r["probability"] for r in rows) / 100)


def get_pipeline(conn: Connection, today: date) -> dict[str, Any]:
    rows = list_rows(conn, today, visible_on_board(today), order_by=[deals.c.position, deals.c.id])
    columns = []
    for stage in STAGES:
        column_deals = [r for r in rows if r["stage"] == stage]
        columns.append(
            {
                "stage": stage,
                "label": LABELS[stage],
                "is_open": is_open(stage),
                "deals": column_deals,
                "count": len(column_deals),
                "total_value": sum(r["value"] for r in column_deals),
                "expected_revenue": expected(column_deals),
            }
        )
    open_rows = [r for r in rows if is_open(r["stage"])]
    return {
        "columns": columns,
        "totals": {
            "open_value": sum(r["value"] for r in open_rows),
            "expected_revenue": expected(open_rows),
            "open_count": len(open_rows),
        },
        "closed_window_days": CLOSED_WINDOW_DAYS,
    }
