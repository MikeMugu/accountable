# Testing

How Accountable is tested. Each area file lists the test files that cover it. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Principles

- **Tests never touch the dev data.** Every test run uses its own SQLite file, set through `ACCOUNTABLE_DB`. pytest makes a fresh file for each test, and Playwright makes one for each run. If `ACCOUNTABLE_DB` points at the dev file, the backend refuses to start in test mode.
- **Tests never touch Supabase.** In test mode the backend ignores `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`, even when `.env` has them, and signs people in through its own stand-in for Supabase Auth, with fixed test users and no real password (`users.md`). `npm run check` passes the same with or without a `.env`, and CI needs no secrets.
- **Fixed inputs.**
  - Business rules that depend on the date take a `today` argument, so pytest can pin the date.
  - The seed is deterministic.
  - End-to-end assertions are worked out from the data the test can see, not from hard-coded numbers that change with the calendar.
- **Every requirement has at least one test.** Test names or comments mention the requirement IDs they cover (for example `test_r_stg_7_reverts_customer_status`), so `grep R-STG-7` finds them.
- **Test what the user sees.** Playwright finds elements by role, label and text. A `data-testid` is added only where nothing else is stable, such as pipeline columns and cards.
- **No sleeps.** Tests wait for something visible or a network response, never for a fixed time.
- **Fast unit tests.** Every Vitest and pytest test runs in under a second on a developer's computer, because CI runs on a much slower machine. Anything slow, such as fetching signing keys or building the full seed, is done once per run or replaced with a stand-in. Both runners report their slowest tests, so a slow one is easy to spot.
- **At least 80% unit test coverage.** Vitest needs 80% of lines, statements, functions and branches, and pytest 80% of statements. Coverage leaves out tests, test helpers, generated types and `main.tsx`, which only mounts the app.
- **Checks are never weakened.** No disable comments, ignores or lowered thresholds. A rule that doesn't suit the code is raised with a person first.
- **Passing tests aren't the finish line.** A person also tries the app by hand (Manual acceptance check, below).

## Running the tests and checks

| Command | What it does |
|---|---|
| `npm run check` | Every check, one after another, exiting non-zero if any fails: Prettier and ESLint for the frontend, ruff format and ruff check for the backend, tsc and ty, gitleaks over the history of the current commit (not other branches) and the files on disk, printing each finding with the secret redacted, then `npm test`. ESLint and ruff allow a cyclomatic complexity of at most 15 per function, and ESLint fails on warnings too. gitleaks allows the git-ignored `.env` |
| `npm run check:quick` | The same without the end-to-end tests |
| `npm run format` | Fixes the formatting with Prettier and ruff format |
| `npm test` | Runs Vitest, then pytest, then Playwright. All three always run, and it exits non-zero if any fails. Needs nothing else running, and can run beside `npm run dev`. |
| `npm run test:web` | Vitest only, with coverage (`npm -w frontend run test -- path/to/file.test.ts` for one file) |
| `npm run test:api` | pytest only, with coverage (`uv run pytest backend/tests/test_deals.py -k name` for one test) |
| `npm run test:e2e` | Playwright only (`npx playwright test e2e/pipeline.spec.ts` for one file, `--headed` to watch) |
| `npm run gen:api` | Regenerates the frontend's API types after a backend change. `test_openapi.py` fails until this is run |

## Backend tests (pytest, `backend/tests/`)

A `conftest.py` fixture creates a temporary database and the tables, overrides `get_today` with a fixed date and `get_user` with a test user, and yields a FastAPI `TestClient` and a connection. The sign-in tests use a client without the `get_user` override, with tokens from the test stand-in. Data is built with small factory helpers (`factories.py`), not the full seed, except in `test_seed.py`.

## Frontend tests (Vitest, `frontend/src/**/*.test.ts(x)`)

Vitest runs in `jsdom` with React Testing Library, and mocks the API at the fetch layer. Components render as a signed-in test user unless the test is about signing in, and the Supabase Auth client is mocked.

Besides these, every page, form, record page, timeline, chart, shared UI component, the app shell and the API client has a test file beside it. Each one checks what the user sees and what is sent to the API, through roles, labels and visible text.

## End-to-end tests (Playwright, `e2e/`)

**Setup** (`playwright.config.ts` and `e2e/fixtures.ts`):

- `webServer` starts the backend on port 8001, with `ACCOUNTABLE_DB` set to a temp file and `ACCOUNTABLE_TEST=1`. It also starts the frontend on port 5174 (with `--bypass-lock`), proxying to 8001. Neither touches the dev ports, so the tests can run while `npm run dev` is up.
- The tests use the installed Google Chrome (`channel: "chrome"`) at a 1440 by 900 viewport.
- The backend runs in test mode, so the browser signs in through the backend's stand-in for Supabase Auth. A setup project signs in as Test User once and saves the session, which every test starts with. Tests about signing in start signed out, and `who.spec.ts` also signs in as Second User.
- `workers: 1`, because the tests share one database. Before every test, a `POST /api/test/reset` call reseeds the database, so tests don't depend on each other. That endpoint only exists when `ACCOUNTABLE_TEST=1`.
- A shared fixture records `console.error` messages, `pageerror` events and any request to a host other than this machine, and fails the test if there are any. That includes any request to Supabase.
- Traces and screenshots are kept on failure. Video is off, because it would need an extra ffmpeg download.
- The ui-check agent uses the same test mode and the same test users, never the dev app's real sign-in.
- Dragging uses `page.mouse` down, several move steps and up, because dnd-kit ignores the synthetic events `dragTo` sends. One test also moves a card with the keyboard (R-PIPE-9).

## Manual acceptance check

Before a change is called done, a person runs `npm run seed` and `npm run dev`, with the Supabase settings in `.env` and two users set up in Supabase, and works through this list in Chrome with the console open, the way a salesperson would. The result is recorded in `docs/STATUS.md`.

1. Signed out, open a deal's address and check the sign-in screen shows. Try a wrong password, then sign in and check the deal opens. Check the initials and the name and email in the user menu.
2. The dashboard loads with all charts and figures and looks on brand. The numbers make sense against the pipeline.
3. On each table: search, sort both ways, add a record, edit it, delete it, and read the delete dialog's counts.
4. On contacts: filter by each status.
5. Open an organization, a contact and a deal, and follow every link between them.
6. Log a note, a call and an email, one linked to both a contact and a deal. Add a follow-up due tomorrow and check it on the dashboard, then mark it done.
7. On the pipeline: drag a deal through each stage to Won, and check the totals, the contact's new status and both timelines. Drag it back out and check the contact reverts. Reorder cards in a column, then refresh.
8. Try to save each form with required fields missing and with a bad email.
9. Refresh, stop and restart the app, and check every change is still there. Run `npm run seed` and check the sample data is back.
10. Look at every screen at 1440px and 1024px wide for layout, spacing, type, colors and alignment, against the `brand` skill. Compare the dashboard and pipeline side by side with `docs/mockups/final-dashboard.png` and `final-pipeline.png`.
11. Pick Dark in the user menu and repeat step 10's look at every screen, including the sign-in screen, the search dropdown, the user menu, dialogs, toasts, menus, charts and their tooltips. Reload and check it stays dark with no flash of light mode. Pick System and switch the computer between light and dark, and check the app follows. Pick Light and check light mode is unchanged.
12. In the top bar's search, type part of an organization's, a contact's and a deal's name in mixed case, and open each with the arrow keys and Enter or a click.
13. Check a sample record says "Added by Sample data". Add a contact and log an activity, then sign out, sign in as the second user in another browser, edit the contact, and check both names show where they should.
14. Sign out and check the sign-in screen shows and Back shows no data.
15. With all three settings in `.env`, run `npm run build` and `npm start`, open `http://localhost:8000`, sign in against Supabase, and repeat steps 2 and 12 on the team's data. Edit one record, restart, check the change is still there, then put it back. Refresh a record's page to check direct links work.
16. The console shows no errors or warnings at the end.
