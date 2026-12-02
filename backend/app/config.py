"""Settings. The only module that reads environment variables."""

import os
from dataclasses import dataclass
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[2]
DEV_DB_PATH = (REPO_ROOT / "data" / "accountable.db").resolve()


@dataclass(frozen=True)
class Settings:
    db_path: Path
    test_mode: bool = False

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.db_path.as_posix()}"


def load_settings() -> Settings:
    db_path = Path(os.environ.get("ACCOUNTABLE_DB") or DEV_DB_PATH).resolve()
    test_mode = os.environ.get("ACCOUNTABLE_TEST") == "1"
    check_settings(db_path, test_mode)
    return Settings(db_path=db_path, test_mode=test_mode)


def check_settings(db_path: Path, test_mode: bool) -> None:
    """Test mode must never run against the dev database (R-RUN-6)."""
    if test_mode and db_path.resolve() == DEV_DB_PATH:
        raise RuntimeError(
            "ACCOUNTABLE_TEST=1 needs ACCOUNTABLE_DB to point at a test database, not the dev database"
        )
