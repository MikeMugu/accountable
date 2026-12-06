"""Settings: where the data lives and what the app needs (R-RUN-7, R-DEPLOY-2, R-RUN-6)."""

import pytest

from backend.app.config import MissingSetting, Settings, load_settings, read_env_file
from backend.app.main import create_app

SUPABASE = {
    "SUPABASE_URL": "https://project.supabase.co",
    "SUPABASE_PUBLISHABLE_KEY": "sb_publishable_abc",
    "DATABASE_URL": "postgresql://postgres.project:secret@pooler.supabase.com:5432/postgres",
}


@pytest.fixture
def env(monkeypatch, tmp_path):
    """A clean environment with a test database and no settings file."""
    for name in (*SUPABASE, "ACCOUNTABLE_TEST", "PORT"):
        monkeypatch.delenv(name, raising=False)
    monkeypatch.setenv("ACCOUNTABLE_DB", str(tmp_path / "dev.db"))
    return monkeypatch


@pytest.fixture
def env_file(tmp_path):
    return tmp_path / "settings.env"


def _write(env_file, values: dict[str, str]) -> None:
    env_file.write_text("".join(f"{k}={v}\n" for k, v in values.items()), encoding="utf-8")


def test_r_run_6_test_mode_ignores_supabase_and_the_database_url(env, env_file):
    _write(env_file, SUPABASE)
    for name, value in SUPABASE.items():
        env.setenv(name, value)
    env.setenv("ACCOUNTABLE_TEST", "1")
    settings = load_settings(use_database_url=True, env_file=env_file)
    assert settings.test_mode
    assert settings.supabase_url is None
    assert settings.supabase_publishable_key is None
    assert settings.database_url.startswith("sqlite:///")


def test_r_run_7_dev_uses_sqlite_even_with_a_database_url(env, env_file):
    _write(env_file, SUPABASE)
    settings = load_settings(env_file=env_file)
    assert settings.database_url.startswith("sqlite:///")
    assert settings.supabase_url == "https://project.supabase.co"
    assert settings.supabase_publishable_key == "sb_publishable_abc"


def test_r_deploy_2_npm_start_uses_the_database_url_with_psycopg(env, env_file):
    _write(env_file, SUPABASE)
    settings = load_settings(use_database_url=True, env_file=env_file)
    assert settings.database_url == (
        "postgresql+psycopg://postgres.project:secret@pooler.supabase.com:5432/postgres"
    )


@pytest.mark.parametrize("missing", ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "DATABASE_URL"])
def test_r_run_7_a_missing_setting_stops_with_its_name(env, env_file, missing):
    _write(env_file, {k: v for k, v in SUPABASE.items() if k != missing})
    with pytest.raises(MissingSetting, match=missing):
        load_settings(use_database_url=True, env_file=env_file)


def test_r_run_7_dev_needs_no_database_url(env, env_file):
    _write(env_file, {k: v for k, v in SUPABASE.items() if k != "DATABASE_URL"})
    assert load_settings(env_file=env_file).supabase_url == "https://project.supabase.co"


def test_r_run_7_real_environment_variables_win_over_the_file(env, env_file):
    _write(env_file, SUPABASE)
    env.setenv("SUPABASE_URL", "https://other.supabase.co/")
    settings = load_settings(env_file=env_file)
    assert settings.supabase_url == "https://other.supabase.co"
    assert settings.supabase_publishable_key == "sb_publishable_abc"


def test_the_seed_needs_no_supabase_settings(env, env_file):
    settings = load_settings(require_supabase=False, env_file=env_file)
    assert settings.supabase_url is None


def test_settings_file_lines(env_file):
    env_file.write_text(
        '# a comment\n\nSUPABASE_URL = "https://x.supabase.co"\nBROKEN LINE\nKEY=a=b\n',
        encoding="utf-8",
    )
    assert read_env_file(env_file) == {"SUPABASE_URL": "https://x.supabase.co", "KEY": "a=b"}
    assert read_env_file(env_file.parent / "missing.env") == {}


def test_r_run_7_the_app_wont_start_without_supabase_outside_test_mode(tmp_path):
    with pytest.raises(MissingSetting, match="SUPABASE_URL"):
        create_app(Settings(db_path=tmp_path / "a.db"))
