"""A fresh temporary database per test, a TestClient signed in as Test User, and a pinned 'today'.

The tables come from `create_all`, not the migrations, to keep each test fast;
test_migrations.py checks that the two agree.
"""

from datetime import date

import pytest
from fastapi.testclient import TestClient

from backend.app.auth import Person
from backend.app.config import Settings
from backend.app.db import create_schema, make_engine
from backend.app.deps import get_today, get_user
from backend.app.main import create_app
from backend.app.services import users
from backend.app.services.users import TEST_USER

TODAY = date(2026, 11, 30)


class Clock:
    def __init__(self) -> None:
        self.today = TODAY


class SignedIn:
    """Who the `client` fixture is signed in as. Set `person` to act as someone else."""

    def __init__(self, engine) -> None:
        self.engine = engine
        self.person = TEST_USER

    def __call__(self) -> Person:
        with self.engine.begin() as conn:
            users.upsert(conn, self.person)
        return self.person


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
def signed_in(engine) -> SignedIn:
    return SignedIn(engine)


@pytest.fixture
def anon_app(engine, db_path, clock, tmp_path):
    """The app with real sign-in checks, in test mode, so tokens come from the stand-in."""
    app = create_app(Settings(db_path=db_path, test_mode=True, static_dir=tmp_path / "no-dist"))
    app.state.engine.dispose()
    app.state.engine = engine
    app.dependency_overrides[get_today] = lambda: clock.today
    return app


@pytest.fixture
def app(anon_app, signed_in):
    anon_app.dependency_overrides[get_user] = signed_in
    return anon_app


@pytest.fixture
def client(app):
    return TestClient(app)


@pytest.fixture
def anon_client(anon_app):
    return TestClient(anon_app)
