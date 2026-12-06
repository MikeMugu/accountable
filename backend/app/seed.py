"""Deterministic sample data, dated relative to the day it runs (R-SEED-1 to R-SEED-7).

Run `python -m backend.app.seed --reset` (or `npm run seed`) to wipe the local SQLite database
and reload it. It refuses any other database, so it can never wipe the team's data (R-RUN-4).
"""

import argparse
import random
from datetime import UTC, date, datetime, time, timedelta
from typing import Any, Final, Literal

from sqlalchemy import Connection, Engine, delete, insert, update

from .services import users as users_service
from .services.common import insert_row
from .services.users import SAMPLE_DATA
from .stages import DEFAULT_PROBABILITY, OPEN_STAGES, STAGES, order
from .tables import activities, contacts, deals, events, organizations, users

RANDOM_SEED = 42

ORGANIZATIONS = [
    ("Northwind Logistics", "northwindlogistics.com", "Logistics"),
    ("Harbor & Pine Architects", "harborpine.com", "Architecture"),
    ("Bluefin Analytics", "bluefinanalytics.io", "Software"),
    ("Copperleaf Foods", "copperleaffoods.com", "Food and beverage"),
    ("Meridian Health Partners", "meridianhealth.org", "Healthcare"),
    ("Atlas Freight Co.", "atlasfreight.com", "Logistics"),
    ("Lumen Learning Labs", "lumenlearning.edu", "Education"),
    ("Redwood Dental Group", "redwooddental.com", "Healthcare"),
    ("Kestrel Manufacturing", "kestrelmfg.com", "Manufacturing"),
    ("Saltmarsh Hotels", "saltmarshhotels.com", "Hospitality"),
    ("Orbit Retail", "orbitretail.com", "Retail"),
    ("Ferngrove Software", "ferngrove.dev", "Software"),
    ("Granite Peak Construction", "granitepeak.build", "Construction"),
    ("Tidewater Energy", "tidewaterenergy.com", "Energy"),
    ("Quillon Legal", "quillonlegal.com", "Legal services"),
]

ORG_NOTES = [
    "Prefers quarterly business reviews in person.",
    "Procurement needs three quotes for anything over $25k.",
    "Budget year starts in April.",
    None,
    "Key account. Introduced by a partner.",
]

CONTACT_NAMES = [
    "Avery Brooks",
    "Jordan Ellis",
    "Priya Raman",
    "Marcus Chen",
    "Sofia Alvarez",
    "Liam O'Connor",
    "Hannah Weiss",
    "Daniel Okafor",
    "Grace Kim",
    "Mateo Rossi",
    "Chloe Dubois",
    "Ethan Park",
    "Amara Nwosu",
    "Lucas Novak",
    "Isabel Moreno",
    "Noah Fischer",
    "Maya Patel",
    "Oliver Grant",
    "Zara Hussain",
    "Samuel Reyes",
    "Leah Cohen",
    "Owen Murphy",
    "Nina Petrova",
    "Caleb Wright",
    "Elena Garcia",
    "Ryan Tanaka",
    "Freya Larsen",
    "Isaac Mensah",
    "Ruby Sinclair",
    "Hugo Laurent",
    "Aisha Bello",
    "Felix Hartmann",
    "Clara Jensen",
    "Victor Lima",
    "Tessa Morgan",
    "Adrian Cole",
    "Ivy Thompson",
    "Rafael Duarte",
    "Mila Kowalski",
    "Theo Bennett",
]

JOB_TITLES = [
    "Head of Operations",
    "Chief Financial Officer",
    "IT Director",
    "Procurement Manager",
    "Managing Partner",
    "Office Manager",
    "VP Sales",
    "Operations Lead",
    "CEO",
    "Project Manager",
    "Head of Finance",
    "Practice Manager",
]

LAST_MONTH: Final = "last_month"

# (name, organization index or None, stage, value, close date offset in days, furthest stage for lost deals)
DEALS: list[tuple[str, int | None, str, int, int | Literal["last_month"], str | None]] = [
    ("Fleet tracking pilot", 0, "new", 18000, 60, None),
    ("Website refresh", 6, "new", 9500, 75, None),
    ("Annual support plan", 10, "new", 12000, 90, None),
    ("Data warehouse scoping", None, "new", 15000, 110, None),
    ("Clinic scheduling rollout", 4, "qualified", 42000, 45, None),
    ("Warehouse sensors", 5, "qualified", 27500, 30, None),
    ("Guest wifi upgrade", 9, "qualified", 16000, 40, None),
    ("Reporting dashboard", 11, "qualified", 21000, -6, None),
    ("Site safety training", 12, "qualified", 8500, 130, None),
    ("ERP integration", 8, "proposal", 64000, 20, None),
    ("Patient portal", 7, "proposal", 38000, -15, None),
    ("Energy audit software", 13, "proposal", 29000, 25, None),
    ("Contract review tooling", 14, "proposal", 33000, 150, None),
    ("Route optimisation", 0, "negotiation", 56000, 12, None),
    ("Analytics platform renewal", 2, "negotiation", 72000, 8, None),
    ("Store POS upgrade", 10, "negotiation", 47000, -21, None),
    ("Course platform licence", None, "negotiation", 24000, 5, None),
    ("Supply chain review", 3, "won", 31000, 0, None),
    ("Booking engine", 9, "won", 26000, LAST_MONTH, None),
    ("Design system build", 1, "won", 44000, -35, None),
    ("Telematics bundle", 5, "won", 52000, -70, None),
    ("Lab results integration", 4, "won", 39000, -100, None),
    ("Payroll migration", 8, "won", 23000, -150, None),
    ("Cloud backup plan", 11, "won", 14500, -210, None),
    ("Solar monitoring", 13, "won", 61000, -270, None),
    ("Document automation", 14, "won", 19500, -330, None),
    ("Kitchen inventory app", 3, "lost", 17000, -12, "proposal"),
    ("Campus CRM", 6, "lost", 28000, -45, "negotiation"),
    ("Dental imaging cloud", 7, "lost", 22000, -130, "qualified"),
    ("Factory floor tablets", 8, "lost", 35000, -240, "proposal"),
]

# Hand-set probabilities, to show they are kept (R-STG-2).
PROBABILITY_OVERRIDES = {"Route optimisation": 70, "ERP integration": 35}

TOPICS = [
    "pricing",
    "the rollout plan",
    "contract terms",
    "next quarter's budget",
    "a product demo",
    "the security review",
    "onboarding",
    "renewal options",
    "the implementation timeline",
]
CALLS = [
    "Call with {first} about {topic}",
    "Discovery call with {first}",
    "Check-in call with {first} on {topic}",
]
EMAILS = [
    "Sent {first} a proposal draft",
    "Emailed {first} about {topic}",
    "Sent case studies to {first}",
    "Followed up with {first} on {topic}",
]
NOTES = [
    "{first} asked for a revised quote",
    "Met {first} at the trade show",
    "{first} wants to loop in finance",
    "Notes from the meeting with {first} on {topic}",
    "{first} is comparing us with two other vendors",
]


def start_of_day_utc(day: date) -> str:
    """The moment the server's local day begins, as a UTC timestamp."""
    return datetime.combine(day, time()).astimezone(UTC).strftime("%Y-%m-%dT%H:%M:%SZ")


def _stamp(day: date, today: date, rng: random.Random) -> str:
    hour, minute = rng.randint(13, 21), rng.randint(0, 59)
    if day < today:
        return f"{day.isoformat()}T{hour:02d}:{minute:02d}:00Z"
    # An afternoon time today could still be ahead of the clock, so today's entries take the
    # start of the day. The random draws above still happen, so the rest of the data is unchanged.
    return start_of_day_utc(day)


def _email(name: str, domain: str | None) -> str:
    first, last = name.lower().replace("'", "").split(" ", 1)
    return f"{first}.{last.replace(' ', '')}@{domain or 'gmail.com'}"


def seed(conn: Connection, today: date) -> None:
    rng = random.Random(RANDOM_SEED)
    created = f"{today.isoformat()}T08:00:00Z"
    stamps = {"created_at": created, "updated_at": created}
    users_service.upsert(conn, SAMPLE_DATA, stamp=created)  # every record is by Sample data

    org_ids = []
    for i, (name, website, industry) in enumerate(ORGANIZATIONS):
        org_ids.append(
            insert_row(
                conn,
                organizations,
                {
                    "name": name,
                    "website": f"https://{website}",
                    "industry": industry,
                    "notes": ORG_NOTES[i % len(ORG_NOTES)],
                    **stamps,
                },
                SAMPLE_DATA.id,
            )
        )

    # 36 contacts spread over the organizations, 4 with none (R-SEED-6).
    contact_rows: list[dict[str, Any]] = []
    for i, name in enumerate(CONTACT_NAMES):
        org_index = i % len(ORGANIZATIONS) if i < 36 else None
        status = rng.choices(["lead", "qualified", "customer"], weights=[5, 4, 1])[0]
        values = {
            "name": name,
            "email": _email(name, ORGANIZATIONS[org_index][1] if org_index is not None else None),
            "phone": f"+1 (555) {rng.randint(200, 989):03d}-{rng.randint(1000, 9999):04d}",
            "job_title": rng.choice(JOB_TITLES) if org_index is not None else None,
            "status": status,
            "organization_id": org_ids[org_index] if org_index is not None else None,
        }
        values["id"] = insert_row(conn, contacts, {**values, **stamps}, SAMPLE_DATA.id)
        values["org_index"] = org_index
        contact_rows.append(values)

    deal_rows: list[dict[str, Any]] = []
    no_org_contacts = [c for c in contact_rows if c["org_index"] is None]
    for i, (name, org_index, stage, value, offset, lost_furthest) in enumerate(DEALS):
        if offset == LAST_MONTH:
            offset = -(today.day + 4)
        close = today + timedelta(days=offset)
        if org_index is None:
            contact = no_org_contacts[i % len(no_org_contacts)]
        else:
            contact = rng.choice([c for c in contact_rows if c["org_index"] == org_index])
        if stage in OPEN_STAGES:
            start = today - timedelta(days=rng.randint(20, 120))
            end = today - timedelta(days=1)
            furthest = stage
            path = STAGES[: order(stage) + 1]
        else:
            start = close - timedelta(days=rng.randint(30, 90))
            end = close
            furthest = "negotiation" if stage == "won" else lost_furthest
            if furthest is None:
                raise ValueError(f"Lost deal {name!r} needs the furthest stage it reached")
            path = STAGES[: order(furthest) + 1] + [stage]
        values = {
            "name": name,
            "stage": stage,
            "value": value,
            "probability": PROBABILITY_OVERRIDES.get(name, DEFAULT_PROBABILITY[stage]),
            "close_date": close.isoformat(),
            "position": 0,
            "furthest_stage": furthest,
            "organization_id": org_ids[org_index] if org_index is not None else None,
            "contact_id": contact["id"],
            "created_at": f"{start.isoformat()}T09:00:00Z",
            "updated_at": f"{end.isoformat()}T09:00:00Z",
        }
        deal_id = insert_row(conn, deals, values, SAMPLE_DATA.id)
        deal_rows.append({**values, "id": deal_id, "start": start, "end": end, "contact": contact})

        # Stage-change entries that match the deal's history (R-SEED-3).
        steps = len(path) - 1
        span = max((end - start).days, steps)
        for step in range(1, len(path)):
            day = start + timedelta(days=round(span * step / steps)) if step < steps else end
            conn.execute(
                insert(events).values(
                    kind="stage_changed",
                    occurred_at=_stamp(day, today, rng),
                    from_stage=path[step - 1],
                    to_stage=path[step],
                    deal_id=deal_id,
                    **stamps,
                )
            )

        # A win makes the contact a customer, with the entry saying so.
        if stage == "won" and contact["status"] != "customer":
            conn.execute(
                insert(events).values(
                    kind="became_customer",
                    occurred_at=_stamp(end, today, rng),
                    previous_status=contact["status"],
                    contact_id=contact["id"],
                    deal_id=deal_id,
                    **stamps,
                )
            )
            # Passing updated_at keeps the table's "now" default out of the data (R-SEED-5).
            conn.execute(
                update(contacts)
                .where(contacts.c.id == contact["id"])
                .values(status="customer", updated_at=stamps["updated_at"])
            )
            contact["status"] = "customer"

    # Positions: each column ordered by close date.
    for stage in STAGES:
        in_stage = sorted(
            (d for d in deal_rows if d["stage"] == stage), key=lambda d: (d["close_date"], d["id"])
        )
        for position, deal in enumerate(in_stage):
            conn.execute(
                update(deals)
                .where(deals.c.id == deal["id"])
                .values(position=position, updated_at=deal["updated_at"])
            )

    _seed_activities(conn, today, rng, deal_rows, contact_rows, stamps)


def _seed_activities(
    conn: Connection,
    today: date,
    rng: random.Random,
    deal_rows: list[dict[str, Any]],
    contact_rows: list[dict[str, Any]],
    stamps: dict[str, str],
) -> None:
    open_deals = [d for d in deal_rows if d["stage"] in OPEN_STAGES]
    for i in range(80):
        # Follow-ups: 4 overdue, 4 due this week, 6 done, 3 later (R-SEED-4).
        follow_up, done = None, 0
        if i < 4:
            follow_up = today - timedelta(days=[2, 3, 4, 6][i])
        elif i < 8:
            follow_up = today + timedelta(days=[1, 2, 4, 6][i - 4])
        elif i < 14:
            follow_up, done = today - timedelta(days=rng.randint(2, 30)), 1
        elif i < 17:
            follow_up = today + timedelta(days=rng.randint(10, 25))

        recent = i >= 70  # a few very recent ones, on open deals, for the recent activity list
        if i < 17 or recent or rng.random() < 0.75:
            deal = open_deals[i % len(open_deals)] if (i < 17 or recent) else rng.choice(deal_rows)
            contact = deal["contact"] if rng.random() < 0.6 else None
            earliest, latest = deal["start"], min(deal["end"], today - timedelta(days=1))
        else:
            deal, contact = None, rng.choice(contact_rows)
            earliest, latest = today - timedelta(days=150), today - timedelta(days=1)

        if follow_up is not None:
            latest = min(latest, follow_up - timedelta(days=1))
        earliest = min(earliest, latest)
        day = earliest + timedelta(days=rng.randint(0, (latest - earliest).days))
        if recent:
            # From yesterday back: a time today could still be ahead of the clock.
            day = today - timedelta(days=rng.randint(1, 3))

        person = (contact or (deal["contact"] if deal else None) or rng.choice(contact_rows))[
            "name"
        ].split(" ")[0]
        kind = rng.choice(["note", "call", "email"])
        template = rng.choice({"note": NOTES, "call": CALLS, "email": EMAILS}[kind])
        conn.execute(
            insert(activities).values(
                type=kind,
                description=template.format(first=person, topic=rng.choice(TOPICS)),
                occurred_at=_stamp(day, today, rng),
                follow_up_date=follow_up.isoformat() if follow_up else None,
                done=done,
                contact_id=contact["id"] if contact else None,
                deal_id=deal["id"] if deal else None,
                created_by=SAMPLE_DATA.id,
                updated_by=SAMPLE_DATA.id,
                **stamps,
            )
        )


# Children first, so no foreign key is ever left pointing at a deleted row.
TABLES_TO_EMPTY = (events, activities, deals, contacts, organizations, users)


def empty_tables(conn: Connection) -> None:
    """Delete every row but keep the tables, so the migration history stays true."""
    for table in TABLES_TO_EMPTY:
        conn.execute(delete(table))


def reset_and_seed(engine: Engine, today: date) -> None:
    with engine.begin() as conn:
        empty_tables(conn)
        seed(conn, today)


class NotSQLite(RuntimeError):
    pass


def reset_database(database_url: str, today: date) -> None:
    """`npm run seed`: only ever on a local SQLite file (R-RUN-4)."""
    from .db import is_sqlite, make_engine, migrate

    if not is_sqlite(database_url):
        raise NotSQLite("The seed only resets a local SQLite database. Nothing was changed.")
    engine = make_engine(database_url)
    try:
        migrate(engine)
        reset_and_seed(engine, today)
    finally:
        engine.dispose()


def main() -> None:
    from .config import load_settings

    parser = argparse.ArgumentParser(description="Reset the local database to the sample data")
    parser.add_argument("--reset", action="store_true", help="delete all data first")
    args = parser.parse_args()
    if not args.reset:
        parser.error("--reset is needed: it deletes all data in the local database")
    settings = load_settings(require_supabase=False)
    reset_database(settings.database_url, date.today())
    print(f"Sample data loaded into {settings.db_path}")


if __name__ == "__main__":
    main()
