"""Engines and migrations. The only module that knows which kind of database it talks to."""

from pathlib import Path

from alembic import command
from alembic.config import Config
from sqlalchemy import Connection, Engine, create_engine, event, inspect, make_url

from .tables import metadata

MIGRATIONS_DIR = Path(__file__).resolve().parents[1] / "migrations"
BASELINE = "0001"


def is_sqlite(database_url: str) -> bool:
    return make_url(database_url).get_backend_name() == "sqlite"


def make_engine(database_url: str) -> Engine:
    if not is_sqlite(database_url):
        # Supabase's session pooler: a small pool, and connections checked before use, since
        # the pooler and Render's sleep both drop idle connections.
        return create_engine(database_url, pool_pre_ping=True, pool_size=3, max_overflow=2)

    path = make_url(database_url).database
    if path and path != ":memory:":
        Path(path).parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(database_url)

    @event.listens_for(engine, "connect")
    def _sqlite_pragmas(dbapi_conn, _record):
        cursor = dbapi_conn.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def _alembic_config(conn: Connection) -> Config:
    config = Config()
    config.set_main_option("script_location", str(MIGRATIONS_DIR))
    config.attributes["connection"] = conn
    return config


def _upgrade(conn: Connection) -> None:
    config = _alembic_config(conn)
    tables = set(inspect(conn).get_table_names())
    if "deals" in tables and "alembic_version" not in tables:
        # A database made with create_all before migrations existed: it is at the baseline.
        command.stamp(config, BASELINE)
    command.upgrade(config, "head")


def migrate(engine: Engine) -> None:
    """Bring the database up to the latest migration (R-RUN-3)."""
    sqlite = engine.dialect.name == "sqlite"
    with engine.connect() as conn:
        if sqlite:
            # SQLite's batch migrations copy and drop tables; with foreign keys on, dropping a
            # parent table would cascade to its children. The pragma only works outside a
            # transaction.
            conn.exec_driver_sql("PRAGMA foreign_keys=OFF")
            conn.commit()
        try:
            with conn.begin():
                _upgrade(conn)
        finally:
            if sqlite:
                conn.exec_driver_sql("PRAGMA foreign_keys=ON")
                conn.commit()


RECORD_TABLES = ("organizations", "contacts", "deals", "activities")


def has_data(engine: Engine) -> bool:
    """Any record at all. The users table doesn't count: migration 0002 adds Sample data."""
    with engine.connect() as conn:
        return any(
            conn.execute(metadata.tables[name].select().limit(1)).first() is not None
            for name in RECORD_TABLES
        )


def create_schema(engine: Engine) -> None:
    """For the tests only, which build their tables quickly from tables.py."""
    metadata.create_all(engine)
