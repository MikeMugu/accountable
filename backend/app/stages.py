"""Pipeline stages and the rules that depend only on a stage or a date."""

from datetime import date
from typing import Literal

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]

STAGES: list[str] = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES: list[str] = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES: list[str] = ["won", "lost"]

LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

DEFAULT_PROBABILITY = {
    "new": 5,
    "qualified": 10,
    "proposal": 25,
    "negotiation": 60,
    "won": 80,
    "lost": 20,
}


def order(stage: str) -> int:
    return STAGES.index(stage)


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: str | date | None, today: date) -> bool:
    """Open and its close date is before today (R-STG-6)."""
    if not is_open(stage) or close_date is None:
        return False
    if isinstance(close_date, str):
        close_date = date.fromisoformat(close_date)
    return close_date < today


def next_furthest(current: str, new_stage: str) -> str:
    """The furthest open stage reached. Won counts as Negotiation, Lost changes nothing."""
    reached = "negotiation" if new_stage == "won" else new_stage
    if not is_open(reached):
        return current
    return reached if order(reached) > order(current) else current
