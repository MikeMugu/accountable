// `npm run dev:test`: the app in test mode on ports 8002 and 5175, with a fresh temp database
// and the stand-in for Supabase Auth, so ui-check signs in without anyone's real password.
// A script rather than inline env vars, so it works the same in Windows' shell.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

import concurrently from "concurrently";

const API_PORT = 8002;
const WEB_PORT = 5175;
const db = path.join(os.tmpdir(), "accountable-dev-test.db");
fs.rmSync(db, { force: true });

const { result } = concurrently(
  [
    {
      name: "api",
      command: `uv run python -m uvicorn backend.app.main:create_app --factory --host 127.0.0.1 --port ${API_PORT}`,
      env: { ACCOUNTABLE_DB: db, ACCOUNTABLE_TEST: "1" },
      prefixColor: "cyan",
    },
    {
      name: "web",
      command: "npm -w frontend run dev -- --bypass-lock",
      env: { ACCOUNTABLE_WEB_PORT: String(WEB_PORT), ACCOUNTABLE_API_URL: `http://127.0.0.1:${API_PORT}` },
      prefixColor: "green",
    },
  ],
  { killOthersOn: ["failure", "success"] },
);
console.log(`Test-mode app: http://localhost:${WEB_PORT} (sign in as test.user@example.com, any password)`);
result.catch(() => process.exit(1));
