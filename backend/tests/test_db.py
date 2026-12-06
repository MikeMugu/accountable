import pytest
from sqlalchemy import delete, insert, select, text
from sqlalchemy.exc import IntegrityError

from backend.app.services.users import SAMPLE_DATA, upsert
from backend.app.tables import activities, contacts, deals

WHO = {"created_by": SAMPLE_DATA.id, "updated_by": SAMPLE_DATA.id}


@pytest.fixture(autouse=True)
def sample_data_user(engine):
    with engine.begin() as conn:
        upsert(conn, SAMPLE_DATA)


def test_foreign_keys_are_on(engine):
    with engine.connect() as conn:
        assert conn.execute(text("PRAGMA foreign_keys")).scalar() == 1


def test_cascade_deletes_activity_with_its_contact(engine):
    with engine.begin() as conn:
        cid = conn.execute(
            insert(contacts).values(name="A", status="lead", **WHO)
        ).inserted_primary_key[0]
        conn.execute(
            insert(activities).values(
                type="note",
                description="x",
                occurred_at="2026-01-01T00:00:00Z",
                contact_id=cid,
                **WHO,
            )
        )
        conn.execute(delete(contacts).where(contacts.c.id == cid))
        assert conn.execute(select(activities)).first() is None


@pytest.mark.parametrize(
    "table,values",
    [
        (
            deals,
            {
                "name": "d",
                "stage": "pending",
                "value": 1,
                "probability": 5,
                "position": 0,
                "furthest_stage": "new",
            },
        ),
        (
            deals,
            {
                "name": "d",
                "stage": "new",
                "value": -1,
                "probability": 5,
                "position": 0,
                "furthest_stage": "new",
            },
        ),
        (
            deals,
            {
                "name": "d",
                "stage": "new",
                "value": 1,
                "probability": 101,
                "position": 0,
                "furthest_stage": "new",
            },
        ),
        (contacts, {"name": "c", "status": "vip"}),
        (activities, {"type": "note", "description": "x", "occurred_at": "2026-01-01T00:00:00Z"}),
        (
            activities,
            {
                "type": "sms",
                "description": "x",
                "occurred_at": "2026-01-01T00:00:00Z",
                "contact_id": None,
            },
        ),
    ],
)
def test_check_constraints_reject_bad_rows(engine, table, values):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(insert(table).values(**values, **WHO))


def test_r_who_1_who_must_be_a_known_person(engine):
    with pytest.raises(IntegrityError), engine.begin() as conn:
        conn.execute(
            insert(contacts).values(name="A", status="lead", created_by="nobody", updated_by="x")
        )
