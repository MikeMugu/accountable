"""Write the API's OpenAPI schema to a file, for `npm run gen:api`."""

import json
import sys
from pathlib import Path

from .config import DEV_DB_PATH, Settings


def schema() -> dict:
    from .main import create_app

    return create_app(Settings(db_path=DEV_DB_PATH, test_mode=False)).openapi()


def main() -> None:
    target = Path(sys.argv[1] if len(sys.argv) > 1 else "frontend/src/api/openapi.json")
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(schema(), indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(f"Wrote {target}")


if __name__ == "__main__":
    main()
