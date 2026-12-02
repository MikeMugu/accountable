"""A fresh temporary database per test, a TestClient, and a pinned 'today'."""

from datetime import date

import pytest
from fastapi.testclient import TestClient

from backend.app.config import Settings
from backend.app.db import create_schema, make_engine
from backend.app.deps import get_today
from backend.app.main import create_app

TODAY = date(2026, 11, 30)


class Clock:
    def __init__(self) -> None:
        self.today = TODAY


@pytest.fixture
def clock() -> Clock:
    return Clock()


@pytest.fixture
def db_path(tmp_path):
    return tmp_path / "test.db"


@pytest.fixture
def engine(db_path):
    engine = make_engine(f"sqlite:///{db_path.as_posix()}")
    create_schema(engine)
    yield engine
    engine.dispose()


@pytest.fixture
def app(engine, db_path, clock):
    app = create_app(Settings(db_path=db_path, test_mode=False))
    app.state.engine.dispose()
    app.state.engine = engine
    app.dependency_overrides[get_today] = lambda: clock.today
    return app


@pytest.fixture
def client(app):
    return TestClient(app)
