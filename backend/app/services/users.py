"""The people who use Accountable, kept in step with Supabase (R-USER-1, R-USER-3)."""

from sqlalchemy import Connection, insert, select, update

from ..auth import Person
from ..tables import now_iso, users

SAMPLE_DATA = Person(id="sample-data", email=None, name="Sample data")
TEST_USER = Person(
    id="00000000-0000-4000-8000-000000000001", email="test.user@example.com", name="Test User"
)
SECOND_USER = Person(
    id="00000000-0000-4000-8000-000000000002", email="second.user@example.com", name="Second User"
)
TEST_USERS = (TEST_USER, SECOND_USER)


def upsert(conn: Connection, person: Person, stamp: str | None = None) -> None:
    """Add the person, or update their email and name if they changed. No write otherwise."""
    current = conn.execute(select(users).where(users.c.id == person.id)).mappings().first()
    values = {"email": person.email, "name": person.name}
    if current is None:
        stamp = stamp or now_iso()
        conn.execute(
            insert(users).values(id=person.id, created_at=stamp, updated_at=stamp, **values)
        )
    elif (current["email"], current["name"]) != (person.email, person.name):
        conn.execute(update(users).where(users.c.id == person.id).values(**values))
