"""The built frontend is served beside the API (R-DEPLOY-1, R-DEPLOY-5)."""

import pytest
from fastapi.testclient import TestClient

from backend.app.config import Settings
from backend.app.main import create_app

INDEX = "<!doctype html><title>Accountable</title>"


@pytest.fixture
def client(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text(INDEX, encoding="utf-8")
    (dist / "assets" / "app.js").write_text("console.log('app')", encoding="utf-8")
    (tmp_path / "secret.txt").write_text("not for the web", encoding="utf-8")
    settings = Settings(db_path=tmp_path / "a.db", test_mode=True, static_dir=dist)
    return TestClient(create_app(settings))


@pytest.mark.parametrize("path", ["/", "/deals/3", "/contacts", "/pipeline?x=1"])
def test_r_deploy_5_app_addresses_get_index_html(client, path):
    response = client.get(path)
    assert response.status_code == 200
    assert response.text == INDEX


def test_r_deploy_1_built_files_are_served_as_themselves(client):
    response = client.get("/assets/app.js")
    assert response.status_code == 200
    assert response.text == "console.log('app')"


@pytest.mark.parametrize("path", ["/api/nothing-here", "/api", "/api/deals/1/nope"])
def test_r_deploy_5_api_paths_are_never_index_html(client, path):
    response = client.get(path)
    assert response.status_code == 404
    assert response.headers["content-type"] == "application/json"


def test_files_outside_the_build_are_not_served(client):
    assert client.get("/../secret.txt").text == INDEX
    assert client.get("/%2e%2e/secret.txt").text == INDEX


def test_other_methods_still_get_a_404(client):
    assert client.post("/api/test/nothing").status_code == 404
    assert client.post("/deals/3").status_code == 404
