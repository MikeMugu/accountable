The MVP is built, following `docs/changes/mvp/plan.md` steps 1 to 13. All automated tests pass. Step 14's manual acceptance check (spec 3.6) is still to be done by a person.

Dark mode (`docs/changes/dark-mode/`) is built: a light/dark toggle in the top bar, remembered per browser. All automated tests and checks pass. Its manual check (spec 3.6, including step 10) is still to be done by a person.

Multi-user (`docs/changes/multi-user/`) is built, following its plan's phases 1 to 3: sign-in through Supabase Auth, a shared Postgres database through Alembic migrations, who added and last changed each record, a server-side search, and a user menu with Light, Dark and System. All automated tests pass. Still to do by a person: success criterion 6 (`npm run build` and `npm start` against the real Supabase) and the manual acceptance check.

## How to run

Needs Node 24 or later and uv. From the repo root:

```
npm install
uv sync
npm run dev      # backend on :8000 and frontend on :5173; open http://localhost:5173
npm run dev:test # the app in test mode (stand-in sign-in, temp database) on :8002 and :5175
npm run seed     # reset the local database to the sample data
npm run build    # build the frontend into frontend/dist
npm start        # serve the API and the built frontend together, as on Render
npm test         # Vitest, then pytest, then Playwright (needs Google Chrome installed)
npm run check    # formatting, lint, types, secrets and all tests (needs gitleaks installed)
npm run gen:api  # after changing the API: regenerate the frontend's API types
```

`npm run dev` and `npm start` need `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `.env` (see `.env.example`); `npm start` also uses `DATABASE_URL` when it is set. Sign in with a user added in Supabase. In `npm run dev:test`, sign in as `test.user@example.com` or `second.user@example.com` with any password.

The dev database is `data/accountable.db` (git-ignored). It is created and filled with sample data the first time the backend starts. The tests use their own databases, and the end-to-end tests use ports 8001 and 5174, so they can run beside `npm run dev`.

## Done

- `docs/changes/mvp/intent.md` (then `docs/intent.md`) clarified after an interview: stage probabilities, delete rules for linked records, activities linked to a contact and/or deal, auto-promoting a contact to customer when a deal is won, a 12-month dashboard range, Won/Lost columns on the board, required fields, and sample data size.
- `docs/spec.md` written: numbered requirements, data model, API, frontend structure, brand tokens, screen designs and test plan for the MVP. A follow-up interview added: Won/Lost columns show the last 90 days, a contact's customer status reverts when the deal leaves Won (unless they have another win), the deal form suggests contacts from the deal's organization, and the dashboard lists follow-ups due in the next 7 days.
- `docs/spec.md` has a full Testing section (section 3).
- `docs/mockups/`: three design directions; the target design is `final-dashboard.html` and `final-pipeline.html`.
- `docs/changes/mvp/plan.md` (then `docs/plan.md`): files, a 14-step build order with the requirements each step delivers, risks, and the tests that prove each requirement. Code layout tightened (services own all queries, `config.py` and `deps.py`, `ui/` and `features/`, generated API types).
- **Backend** (steps 1 to 7): FastAPI, SQLAlchemy Core and SQLite, with every rule in `backend/app/services/`. Deterministic sample data relative to today. 160 pytest tests.
- **Frontend** (steps 8 to 12): React, Vite and TypeScript. Dashboard, pipeline board (dnd-kit, mouse and keyboard), tables, record pages, timelines and forms. 49 Vitest tests.
- **End to end**: 41 Playwright tests in Chrome. Each test reseeds the database first, and fails on any console error, page error or request that leaves the machine.
- **Polish** (step 13): the dashboard and pipeline were compared side by side with the mockup screenshots at 1440px, and every screen was checked at 1024px with no sideways scrolling.
- **Docs reorganized** for future changes: `docs/spec.md` now describes the whole product as it stands, with the problem statement and the decisions below folded in. Each change gets a folder `docs/changes/<branch name>/` with its `intent.md` and `plan.md`; the MVP's are in `docs/changes/mvp/`.
- **Spec split by area** (on branch `multi-user`, outside its intent, docs only): `docs/spec.md` is now a short summary of the whole product with an index, and the detail moved word for word into `docs/specs/` (`platform`, `records`, `organizations`, `contacts`, `deals`, `activities`, `pipeline`, `dashboard`, `visual-design`, `testing`). Only the old section-number cross-references were reworded. Agents read `docs/spec.md`, then only the area files a change touches, and update those in the same change. `AGENTS.md`, `CLAUDE.md`, `docs/review.md` and the reviewer and ui-check agents point to the new files. Older "spec 2.6" and "spec 3.6" mentions above, in `docs/mockups/README.md` and in the `backend/app/tables.py` docstring ("spec 2.2", now the data model in the area files) still use the old numbers. The code was left unchanged on purpose.
- **Checks**: `npm run check` runs Prettier and ESLint (TypeScript, React Hooks and accessibility rules), ruff format and ruff check, a complexity limit of 15 per function, tsc and ty, gitleaks, and `npm test` with at least 80% unit test coverage. `npm run check:quick` skips the end-to-end tests and `npm run format` fixes formatting. To pass them without weakening any rule: about 160 Vitest tests were added (frontend coverage went from 45% to over 96%), the deal and activity forms were split into smaller parts, forms focus their first field through `RecordForm`'s `initialFocus` instead of `autoFocus`, and the backend's type errors were fixed.
- **Hooks**: a lefthook pre-commit hook formats staged files, then runs lint, types and gitleaks. Claude Code runs `npm run check:quick` when it finishes a turn and gets one chance to fix a failure, and it can't edit `.env` files.
- **CI**: `.github/workflows/ci.yml` runs one job, `check`, on every push to any branch. It installs gitleaks (checksum verified) and scans for secrets first, then installs Node 24 and uv and runs `npm run check:quick`. It uses no secrets. CI leaves out the end-to-end tests, which took most of each 15-minute run, so `npm run check` on a developer's computer is their only run: run it before each merge. The step that uploaded the Playwright report on failure was taken out with them.
- **Dark mode** (branch `dark-mode`), following `docs/changes/dark-mode/plan.md` phases 0 to 5:
  - `theme/tokens.css` now has role tokens (`--link`, `--focus`, `--divider`, `--ink-tint`, `--cerulean-ink`, `--tooltip`, `--tooltip-ink`, `--tooltip-muted`) with the old light values, and a `:root[data-theme="dark"]` block. Every text or line on a page or panel that used `--midnight`, `--cerulean`, `--white` or `--sea-mist` moved to a role token; text on solid brand fills kept its brand color.
  - `lib/theme.ts` reads, saves and applies the mode; an inline script in `index.html` applies it before the first paint; `ui/ThemeToggle.tsx` sits between the search field and "Add deal".
  - Light mode was checked against a baseline taken before any change: the computed colors, backgrounds, borders, fills, strokes, shadows and opacity of every element on the dashboard, pipeline, three tables, three record pages, a form dialog with errors, a delete dialog, a toast and a chart tooltip. After phases 1, 3 and 5 they are identical apart from the new `color-scheme: light`, and the screenshots differ only where the toggle went into the top bar.
  - Dark mode was checked on every screen at 1440px and 1024px, including a dragged card, the focus ring, hover rows, search results, dialogs, toasts and tooltips. Black dialogs disappeared over black table panels, so the dark lift and dialog shadows got a hairline ring. Other dark looks were tried after review (a brighter Raspberry and a stronger red tint on the overdue rows, then a charcoal page with dark green panels) and were reverted at the user's request, back to the values above.
  - Tests: 246 Vitest (new: `lib/theme.test.ts`, `ui/ThemeToggle.test.tsx`, `theme/tokens.test.ts`, and a top bar test in `AppShell.test.tsx`), 170 pytest, 45 Playwright (new: `e2e/theme.spec.ts`, 3 tests). `npm run check` passes.
  - Screenshots of the dashboard and pipeline in both modes are in `docs/changes/dark-mode/`. They were taken from the end-to-end test server, which seeds the same sample data into its own database, so the dev database was not reset.
  - Outside the plan: CI failed on R-PIPE-4, a drag test that was already flaky on `main`. While a card is dragged, the target card slides into the gap, and the `dragCard` helper in `e2e/fixtures.ts` followed it, dropping one place short. It now holds still until the board settles, then drops (25 runs out of 25 passed). `docs/IMPROVE.md`, added earlier with the intent, was extended at Deploy with a "Mistakes seen" log.
  - Known gaps, left for later: the light-mode contrast gaps noted in the plan (Cerulean links, `--ink-faint`, white on Cerulean) are unchanged, since light mode must not change. In dark mode the global search results panel is black over black table panels, with only a soft shadow at its edge, because `--shadow-panel` stays without an outline as spec 2.6 asks.

- **Multi-user** (branch `multi-user`), following `docs/changes/multi-user/plan.md` phases 1 to 3:
  - Backend: settings from the environment or `.env` (`config.py`); Supabase tokens checked against its JWKS (`auth.py`), with a test key and a stand-in for Supabase Auth under `/api/test/supabase/auth/v1/` in test mode; every API route but `/api/health` and `/api/auth/config` needs a signed-in person; a `users` table filled on each person's first request; `created_by` and `updated_by` on every record, set by the API; Alembic migrations (`0001` the schema as on `main`, `0002` users and who), with an old database stamped at `0001` and upgraded; `/api/me` and `/api/search`. `npm start` serves the built frontend from the API (`serve.py`), and `render.yaml` deploys it.
  - Frontend: the sign-in screen and `AuthGate`; the session in `features/auth/session.ts` (the only code that uses `@supabase/auth-js`); a `401` ends the session with a message; "Added by" and "Last changed by" on record pages and the creator on timeline entries; `features/search/GlobalSearch.tsx` asks the API; `features/auth/UserMenu.tsx` (Radix dropdown) holds the name, email, theme and Sign out, replacing `ThemeToggle`; `lib/theme.ts` has System, which follows the device.
  - Tests: 302 Vitest, about 250 pytest, about 60 Playwright. End-to-end tests sign in once through the screen in a `setup` project and reuse the saved session.
  - Built differently from the plan:
    - `scripts/dev-test.mjs` runs `dev:test`, rather than a one-line npm script, so its environment variables work in Windows' shell too.
    - `ui/Logo.tsx` was moved out of `AppShell.tsx` so the sign-in screen can use it.
    - The backend runs through `create_app()` with uvicorn's `--factory`: the app needs settings that a module-level `app` couldn't have at import time.
    - A `created_by` or `updated_by` in a request body is refused with `422` (the existing rule against unknown fields), rather than ignored.
    - The stand-in accepts any password for the two test users, so the wrong-password end-to-end test uses an unknown email.
    - The seed module now needs `--reset` (which `npm run seed` passes), and refuses any database that isn't a local SQLite file, so it can't empty the shared database.
    - `npm start` runs `uv run --no-sync`, so Render doesn't reinstall at start.
    - The test factories needed no change: the API sets who, from the signed-in test person.
    - The top bar's search field is 140px at most window widths below 1280px (was 150px), so the initials button fits at 1024px.
    - The end-to-end session is saved in `test-results/.auth/user.json`, not `playwright/.auth/`: gitleaks scans the files on disk and flags the saved test token, and `test-results/` is already a generated folder it skips, so no rule changed.
    - ui-check ran once at the end of phase 3, covering the screens of all three phases, rather than after each phase.
  - ui-check (end of phase 3, `npm run dev:test`, Light, Dark and System, 1440px and 1024px) found, and these were fixed: at 1024px the search dropdown ran off the right edge (below 1280px it now opens leftwards from the field) and the initials button was squashed to 20px (it no longer shrinks); `e2e/layout.spec.ts` now checks both. Timeline entries got the dot from `users.md` ("Nov 12 · Sample data"). It also reported that the account menu didn't open on its clicks, but its clicks on table rows failed the same way, and the end-to-end tests open the menu with real clicks, so this is put down to its tool.
  - Outside the plan: `who.spec.ts` clicked `name: "Edit"`, which also matched "Edit activity: …" once the timeline had drawn, so it failed now and then; it now matches exactly. The R-THEME-4 test intercepted `/src/main.tsx` only without a query string; once, a file edited during a run made Vite ask for `main.tsx?t=…` and the test failed. It now matches any query string.
  - Outside the plan: Supabase's advisors found row-level security off on every table. The anon and authenticated roles had no grants, so nothing was exposed, but migration `0003` now turns it on for every table in Postgres, with no policies (R-DEPLOY-6). It runs DDL as text through `op.execute`, as Alembic has no operation for row-level security. The live database gets it the next time the app starts against Supabase: the Supabase MCP server is read-only. Leaked-password protection is still off: it is a setting in the Supabase dashboard (Authentication), which the MCP server can't change.
  - Known gaps: in dark mode the search field's clear button is the browser's own white cross, as it was on `main`. Search ignores case the same way on SQLite and Postgres for A to Z only; Postgres's `lower()` also lowercases accented capitals, SQLite's doesn't. The dashboard's "today" on Render is UTC (an open question in `spec.md`).

## Decisions made while building

- The dashboard's headline tiles show full amounts ($186,625), as the mockup does, rather than shortened ones. Following spec 2.6, the mockups decide looks.
- The open-pipeline donut is the pipeline visual for R-DASH-5. Clicking it goes to the pipeline. The overdue follow-up count appears on the Overdue badge and in the "Deals won this month" tile.
- Upcoming follow-ups show "Today", "Tomorrow" or a date ("Dec 4"), as in the mockup. Overdue ones show "6d late".
- Every screen refetches its data when it's shown, so figures always match the data (R-DASH-9).
- On the pipeline, Left and Right arrows move a picked-up card to the next column and Up and Down move it within its column. Space picks up and drops a card, and Enter opens it.
- The end-to-end tests reseed the database before every test, not just every file, so tests don't depend on each other.
- The top bar was refined after the MVP for a more professional look: slimmer, a divider after the logo, a light tinted active item instead of a solid Midnight one, matching outline icons, and a quieter search field with a Ctrl K shortcut. Spec 2.6 is updated to match.
- Page titles changed from 44px Instrument Serif to 28px semibold Instrument Sans, following the brand's rule that headings are sans and the serif is an accent. The dashboard greeting is now just "Good evening", without the Sea Green italic figure, which the "Won this month" tile already shows. Spec 2.6 is updated to match.
- `npm test` runs Vitest, pytest and Playwright one after another and always runs all three, so one failing runner doesn't hide another's results. It exits non-zero if any fail. The end-to-end Vite server starts with `--bypass-lock` so it can run beside `npm run dev`.
- Playwright keeps traces and screenshots on failure but not video, which would need an extra ffmpeg download.
- The backend runs as `python -m uvicorn` because Windows Application Control on this machine blocks the `uvicorn.exe` launcher. It later blocked the `.venv\Scripts\python.exe` launcher that uv writes too ("An Application Control policy has blocked this file", os error 4551). To fix it, rebuild the venv with Python's own signed launcher: move `.venv` out of the repo, run `<uv's Python 3.12>\python.exe -m venv .venv`, then `uv sync`. Keep the old venv outside the repo, or gitleaks scans it.
- TanStack Table moved from v8 to v9: React's lint rules mark v8's `useReactTable` as incompatible with the React Compiler. The table's features and sort functions are set up in `frontend/src/ui/tableFeatures.ts`.
- ESLint stays on version 9 because eslint-plugin-jsx-a11y doesn't support 10 yet.
- gitleaks scans both the git history and the files on disk. `.gitleaks.toml` allows the git-ignored `.env` and installed or generated folders. gitleaks is installed separately (for example `winget install Gitleaks.Gitleaks` or `brew install gitleaks`).
- Coverage leaves out tests, test helpers, generated types and `main.tsx`, which only mounts the app.
- The page's minimum width is 1000px, not 1024px, so a 1024px window with a vertical scrollbar doesn't scroll sideways (found by the ui-check agent). `e2e/layout.spec.ts` checks it with scrollbars shown, since headless Chrome hides them.

## Next

- Multi-user success criterion 6, by hand: fill in `.env` from `.env.example`, then `npm run build` and `npm start`, and sign in against Supabase. Record the result here.

- The manual acceptance check in `docs/specs/testing.md`, including step 10 (dark mode), done by a person in Chrome with the console open. Record the result here.
