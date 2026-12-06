import os from "node:os";
import path from "node:path";

import { defineConfig } from "@playwright/test";

// The end-to-end tests run their own backend and frontend on ports 8001 and 5174, against a
// database of their own, so they never touch the dev data and can run beside `npm run dev`.
const API_PORT = 8001;
const WEB_PORT = 5174;
const testDb = path.join(os.tmpdir(), "accountable-e2e.db");
// Test User's session, saved by e2e/auth.setup.ts through the sign-in screen. Same path as in e2e/fixtures.ts.
const SIGNED_IN = "test-results/.auth/user.json";

export default defineConfig({
  testDir: "e2e",
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // On CI, also write an HTML report, which the workflow uploads when the run fails.
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    // Video would need an extra ffmpeg download; traces and screenshots cover failures.
    video: "off",
  },
  // `setup` signs in once through the screen; every other test starts with that session.
  projects: [
    { name: "setup", testMatch: /auth\.setup\.ts/ },
    { name: "chrome", dependencies: ["setup"], use: { storageState: SIGNED_IN } },
  ],
  webServer: [
    {
      command: `uv run python -m uvicorn backend.app.main:create_app --factory --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      env: { ...process.env, ACCOUNTABLE_DB: testDb, ACCOUNTABLE_TEST: "1" } as Record<string, string>,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      // --bypass-lock: the tests use their own port, so they can run beside `npm run dev`.
      command: "npm -w frontend run dev -- --bypass-lock",
      url: `http://localhost:${WEB_PORT}`,
      env: {
        ...process.env,
        ACCOUNTABLE_WEB_PORT: String(WEB_PORT),
        ACCOUNTABLE_API_URL: `http://127.0.0.1:${API_PORT}`,
      } as Record<string, string>,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
