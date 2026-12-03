"""The frontend's committed API schema matches the backend. Run `npm run gen:api` if this fails."""

import json

from backend.app.config import REPO_ROOT
from backend.app.export_openapi import schema


def test_committed_openapi_schema_is_current():
    committed = json.loads(
        (REPO_ROOT / "frontend" / "src" / "api" / "openapi.json").read_text(encoding="utf-8")
    )
    assert committed == json.loads(json.dumps(schema())), "The API changed. Run `npm run gen:api`."
