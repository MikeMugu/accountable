"""Signing in through the test-mode stand-in for Supabase Auth, as the browser does."""

from fastapi.testclient import TestClient

from backend.app.services.users import TEST_USER

TOKEN_PATH = "/api/test/supabase/auth/v1/token"


def sign_in(client: TestClient, email: str = TEST_USER.email or "") -> dict[str, str]:
    """Headers carrying a fresh access token for one of the two test users."""
    response = client.post(
        TOKEN_PATH, params={"grant_type": "password"}, json={"email": email, "password": "any"}
    )
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}
