import os
import subprocess
import sys
from datetime import date

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, insert, select

from backend.app.config import DEV_DB_PATH, REPO_ROOT, Settings, check_settings
from backend.app.db import make_engine
from backend.app.main import create_app
from backend.app.seed import reset_and_seed, reset_database
from backend.app.services.users import SAMPLE_DATA, upsert
from backend.app.tables import deals, organizations

from .signin import sign_in

WHO = {"created_by": SAMPLE_DATA.id, "updated_by": SAMPLE_DATA.id}


def started_app(db_path) -> TestClient:
    """The app as it starts for real: migrations and seeding run on entering the client."""
    settings = Settings(db_path=db_path, test_mode=True, static_dir=db_path.parent / "no-dist")
    return TestClient(create_app(settings))


def test_r_run_5_data_survives_a_restart(db_path, engine):
    with engine.begin() as conn:
        upsert(conn, SAMPLE_DATA)
        conn.execute(insert(organizations).values(name="Kept", **WHO))
    engine.dispose()
    fresh = make_engine(f"sqlite:///{db_path.as_posix()}")
    with fresh.connect() as conn:
        assert conn.execute(select(organizations.c.name)).scalars().all() == ["Kept"]
    fresh.dispose()


def test_r_run_4_reset_wipes_changes(engine):
    reset_and_seed(engine, date(2026, 11, 30))
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Temporary", **WHO))
    reset_and_seed(engine, date(2026, 11, 30))
    with engine.connect() as conn:
        assert "Temporary" not in conn.execute(select(organizations.c.name)).scalars().all()
        assert conn.execute(select(func.count()).select_from(deals)).scalar() == 30


def test_r_run_4_seed_command_resets(tmp_path):
    db = tmp_path / "cli.db"
    engine = make_engine(f"sqlite:///{db.as_posix()}")
    reset_database(f"sqlite:///{db.as_posix()}", date(2026, 11, 30))
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Temporary", **WHO))
    result = subprocess.run(
        [sys.executable, "-m", "backend.app.seed", "--reset"],
        check=False,
        cwd=REPO_ROOT,
        env={**os.environ, "ACCOUNTABLE_DB": str(db)},
        capture_output=True,
        text=True,
    )
    assert result.returncode == 0, result.stderr
    with engine.connect() as conn:
        assert "Temporary" not in conn.execute(select(organizations.c.name)).scalars().all()
        assert conn.execute(select(func.count()).select_from(deals)).scalar() == 30
    engine.dispose()


def test_r_run_3_missing_database_is_created_migrated_and_seeded(tmp_path):
    db = tmp_path / "sub" / "new.db"
    with started_app(db) as client:
        assert len(client.get("/api/deals", headers=sign_in(client)).json()) == 30
    assert db.exists()


def test_r_run_3_existing_data_is_not_reseeded(tmp_path):
    db = tmp_path / "keep.db"
    with started_app(db) as client:
        headers = sign_in(client)
        client.delete("/api/organizations/1", headers=headers)
        client.post("/api/organizations", json={"name": "Mine"}, headers=headers)
    with started_app(db) as client:
        names = [
            o["name"] for o in client.get("/api/organizations", headers=sign_in(client)).json()
        ]
    assert "Mine" in names
    assert len(names) == 15  # 15 seeded, one deleted, one added: not reseeded


def test_r_run_6_test_mode_refuses_the_dev_database():
    with pytest.raises(RuntimeError):
        check_settings(DEV_DB_PATH, test_mode=True)
    check_settings(DEV_DB_PATH, test_mode=False)


def test_reset_endpoint_only_exists_in_test_mode(tmp_path):
    live = Settings(db_path=tmp_path / "a.db", supabase_url="https://example.supabase.co")
    with TestClient(create_app(live)) as client:
        assert client.post("/api/test/reset").status_code == 404
    with started_app(tmp_path / "b.db") as client:
        headers = sign_in(client)
        client.post("/api/organizations", json={"name": "Gone soon"}, headers=headers)
        assert client.post("/api/test/reset").status_code == 200
        organizations = client.get("/api/organizations", headers=sign_in(client)).json()
        assert "Gone soon" not in [o["name"] for o in organizations]
