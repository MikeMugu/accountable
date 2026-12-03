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
from backend.app.seed import reset_and_seed
from backend.app.tables import deals, organizations


def test_r_run_5_data_survives_a_restart(db_path, engine):
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Kept"))
    engine.dispose()
    fresh = make_engine(f"sqlite:///{db_path.as_posix()}")
    with fresh.connect() as conn:
        assert conn.execute(select(organizations.c.name)).scalars().all() == ["Kept"]
    fresh.dispose()


def test_r_run_4_reset_wipes_changes(engine):
    reset_and_seed(engine, date(2026, 11, 30))
    with engine.begin() as conn:
        conn.execute(insert(organizations).values(name="Temporary"))
    reset_and_seed(engine, date(2026, 11, 30))
    with engine.connect() as conn:
        assert "Temporary" not in conn.execute(select(organizations.c.name)).scalars().all()
        assert conn.execute(select(func.count()).select_from(deals)).scalar() == 30


def test_r_run_4_seed_command_resets(tmp_path):
    db = tmp_path / "cli.db"
    env = {**os.environ, "ACCOUNTABLE_DB": str(db)}
    for _ in range(2):
        result = subprocess.run(
            [sys.executable, "-m", "backend.app.seed", "--reset"],
            check=False,
            cwd=REPO_ROOT,
            env=env,
            capture_output=True,
            text=True,
        )
        assert result.returncode == 0, result.stderr
    engine = make_engine(f"sqlite:///{db.as_posix()}")
    with engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(deals)).scalar() == 30
    engine.dispose()


def test_r_run_3_missing_database_is_created_and_seeded(tmp_path):
    db = tmp_path / "sub" / "new.db"
    app = create_app(Settings(db_path=db))
    with TestClient(app) as client:
        assert len(client.get("/api/deals").json()) == 30
    assert db.exists()


def test_r_run_3_existing_data_is_not_reseeded(tmp_path):
    db = tmp_path / "keep.db"
    with TestClient(create_app(Settings(db_path=db))) as client:
        client.post("/api/organizations", json={"name": "Mine"})
    with TestClient(create_app(Settings(db_path=db))) as client:
        assert "Mine" in [o["name"] for o in client.get("/api/organizations").json()]


def test_r_run_6_test_mode_refuses_the_dev_database():
    with pytest.raises(RuntimeError):
        check_settings(DEV_DB_PATH, test_mode=True)
    check_settings(DEV_DB_PATH, test_mode=False)


def test_reset_endpoint_only_exists_in_test_mode(tmp_path):
    with TestClient(create_app(Settings(db_path=tmp_path / "a.db"))) as client:
        assert client.post("/api/test/reset").status_code == 404
    with TestClient(create_app(Settings(db_path=tmp_path / "b.db", test_mode=True))) as client:
        client.post("/api/organizations", json={"name": "Gone soon"})
        assert client.post("/api/test/reset").status_code == 200
        assert "Gone soon" not in [o["name"] for o in client.get("/api/organizations").json()]
