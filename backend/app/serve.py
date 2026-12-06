"""`npm start`: the built app the way Render runs it, on Postgres through DATABASE_URL.

Python rather than a shell command line, so it runs the same in Windows' shell and on Render.
"""

import uvicorn

from .config import load_settings, server_port
from .main import create_app


def main() -> None:
    app = create_app(load_settings(use_database_url=True))
    uvicorn.run(app, host="0.0.0.0", port=server_port(), proxy_headers=True)


if __name__ == "__main__":
    main()
