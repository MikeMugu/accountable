"""The migrations build exactly the tables in tables.py, and keep old data (R-RUN-3)."""

import importlib.util
import io

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.autogenerate import compare_metadata
from alembic.config import Config
from alembic.migration import MigrationContext
from alembic.operations import Operations
from sqlalchemy.exc import IntegrityError

from backend.app.db import MIGRATIONS_DIR, make_engine, migrate
from backend.app.tables import contacts, metadata, organizations, users

STAMP = "2026-01-01T00:00:00Z"


@pytest.fixture
def file_engine(tmp_path):
    engine = make_engine(f"sqlite:///{(tmp_path / 'migrated.db').as_posix()}")
    yield engine
    engine.dispose()


def _upgrade_to(engine, revision: str) -> None:
    with engine.begin() as conn:
        config = Config()
        config.set_main_option("script_location", str(MIGRATIONS_DIR))
        config.attributes["connection"] = conn
        command.upgrade(config, revision)


def _differences(engine) -> list:
    with engine.connect() as conn:
        return compare_metadata(MigrationContext.configure(conn), metadata)


def _version(engine) -> str:
    with engine.connect() as conn:
        return MigrationContext.configure(conn).get_current_revision() or ""


def _old_era_data(engine) -> None:
    """A few rows as they were before people existed."""
    stamps = {"created_at": STAMP, "updated_at": STAMP}
    org = sa.table(
        "organizations", sa.column("name"), sa.column("created_at"), sa.column("updated_at")
    )
    person = sa.table(
        "contacts",
        sa.column("name"),
        sa.column("status"),
        sa.column("organization_id"),
        sa.column("created_at"),
        sa.column("updated_at"),
    )
    with engine.begin() as conn:
        conn.execute(org.insert().values(name="Old Org", **stamps))
        conn.execute(
            person.insert().values(name="Old Contact", status="lead", organization_id=1, **stamps)
        )


def test_r_run_3_an_empty_file_matches_tables_py_exactly(file_engine):
    migrate(file_engine)
    assert _differences(file_engine) == []
    assert _version(file_engine) == "0003"


def test_r_run_3_migrating_twice_changes_nothing(file_engine):
    migrate(file_engine)
    migrate(file_engine)
    assert _differences(file_engine) == []


def test_r_run_3_constraints_survive_the_table_copies(file_engine):
    migrate(file_engine)
    with pytest.raises(IntegrityError), file_engine.begin() as conn:
        conn.execute(
            contacts.insert().values(
                name="x", status="vip", created_by="sample-data", updated_by="sample-data"
            )
        )
    with file_engine.connect() as conn:
        assert conn.exec_driver_sql("PRAGMA foreign_keys").scalar() == 1


def test_r_who_5_old_data_is_kept_and_given_to_sample_data(file_engine):
    _upgrade_to(file_engine, "0001")
    _old_era_data(file_engine)
    migrate(file_engine)
    with file_engine.connect() as conn:
        org = conn.execute(sa.select(organizations)).mappings().one()
        contact = conn.execute(sa.select(contacts)).mappings().one()
        people = conn.execute(sa.select(users.c.id, users.c.name)).all()
    assert (org["name"], org["created_by"], org["updated_by"]) == (
        "Old Org",
        "sample-data",
        "sample-data",
    )
    assert (contact["organization_id"], contact["created_by"]) == (1, "sample-data")
    assert [tuple(p) for p in people] == [("sample-data", "Sample data")]


def test_r_run_3_a_file_with_tables_but_no_history_is_stamped_then_upgraded(file_engine):
    _upgrade_to(file_engine, "0001")
    _old_era_data(file_engine)
    with file_engine.begin() as conn:
        conn.exec_driver_sql("DROP TABLE alembic_version")  # as made by create_all on main
    migrate(file_engine)
    assert _version(file_engine) == "0003"
    assert _differences(file_engine) == []
    with file_engine.connect() as conn:
        assert conn.execute(sa.select(organizations.c.created_by)).scalar() == "sample-data"


def _rls_sql(dialect: str, step: str) -> str:
    """The SQL migration 0003 runs on a dialect, rendered rather than run: tests have no Postgres."""
    path = MIGRATIONS_DIR / "versions" / "0003_row_level_security.py"
    spec = importlib.util.spec_from_file_location("rls_migration", path)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    buffer = io.StringIO()
    context = MigrationContext.configure(
        dialect_name=dialect, opts={"as_sql": True, "output_buffer": buffer}
    )
    with Operations.context(context):
        getattr(module, step)()
    return buffer.getvalue()


def test_r_deploy_6_postgres_turns_on_rls_for_every_table():
    sql = _rls_sql("postgresql", "upgrade")
    for table in [*metadata.tables, "alembic_version"]:
        assert f'ALTER TABLE "{table}" ENABLE ROW LEVEL SECURITY' in sql
    assert 'ALTER TABLE "users" DISABLE ROW LEVEL SECURITY' in _rls_sql("postgresql", "downgrade")


def test_r_deploy_6_sqlite_has_no_rls_so_nothing_runs():
    assert _rls_sql("sqlite", "upgrade") == ""
