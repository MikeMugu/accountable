"""Settings. The only module that reads environment variables and `.env`."""

import os
from collections.abc import Mapping
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEV_DB_PATH = (REPO_ROOT / "data" / "accountable.db").resolve()
ENV_FILE = REPO_ROOT / ".env"
FRONTEND_DIST = REPO_ROOT / "frontend" / "dist"
DEFAULT_PORT = 8000


class MissingSetting(RuntimeError):
    def __init__(self, name: str) -> None:
        super().__init__(
            f"The setting {name} is missing. Add it to .env at the repo root "
            "(.env.example says where to find it in Supabase)."
        )
        self.name = name


@dataclass(frozen=True)
class Settings:
    db_path: Path = DEV_DB_PATH
    test_mode: bool = False
    # Postgres on Supabase, used only by `npm start` and Render (R-DEPLOY-2).
    shared_database_url: str | None = None
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    static_dir: Path = FRONTEND_DIST

    @property
    def database_url(self) -> str:
        return self.shared_database_url or f"sqlite:///{self.db_path.as_posix()}"


def read_env_file(path: Path) -> dict[str, str]:
    """Plain `KEY=value` lines; blank lines and `#` comments are skipped."""
    if not path.is_file():
        return {}
    values = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        key, sep, value = line.strip().partition("=")
        if sep and key and not key.startswith("#"):
            values[key.strip()] = value.strip().strip("\"'")
    return values


def _postgres_driver(url: str) -> str:
    """Supabase gives `postgresql://...`; SQLAlchemy needs to be told to use psycopg 3."""
    for prefix in ("postgresql://", "postgres://"):
        if url.startswith(prefix):
            return "postgresql+psycopg://" + url.removeprefix(prefix)
    return url


def _required(env: Mapping[str, str], name: str) -> str:
    value = env.get(name, "").strip()
    if not value:
        raise MissingSetting(name)
    return value


def load_settings(
    use_database_url: bool = False, require_supabase: bool = True, env_file: Path = ENV_FILE
) -> Settings:
    """`npm start` passes use_database_url; `npm run dev`, the seed and the tests use SQLite."""
    test_mode = os.environ.get("ACCOUNTABLE_TEST") == "1"
    # Test mode never reads .env, so the tests can't reach Supabase (R-RUN-6).
    env = dict(os.environ) if test_mode else {**read_env_file(env_file), **os.environ}
    db_path = Path(env.get("ACCOUNTABLE_DB") or DEV_DB_PATH).resolve()
    check_settings(db_path, test_mode)
    if test_mode:
        return Settings(db_path=db_path, test_mode=True)
    shared = _postgres_driver(_required(env, "DATABASE_URL")) if use_database_url else None
    if not require_supabase:
        return Settings(db_path=db_path, shared_database_url=shared)
    return Settings(
        db_path=db_path,
        shared_database_url=shared,
        supabase_url=_required(env, "SUPABASE_URL").rstrip("/"),
        supabase_publishable_key=_required(env, "SUPABASE_PUBLISHABLE_KEY"),
    )


def server_port() -> int:
    """The port `npm start` listens on: Render sets PORT."""
    return int(os.environ.get("PORT") or DEFAULT_PORT)


def check_settings(db_path: Path, test_mode: bool) -> None:
    """Test mode must never run against the dev database (R-RUN-6)."""
    if test_mode and db_path.resolve() == DEV_DB_PATH:
        raise RuntimeError(
            "ACCOUNTABLE_TEST=1 needs ACCOUNTABLE_DB to point at a test database, not the dev database"
        )
