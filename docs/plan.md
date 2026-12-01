# Plan: building the Accountable MVP

This plan turns `docs/spec.md` into a build order. The spec says what to build and why, and `docs/intent.md` wins if the two disagree. This file only covers how to get there: which files, in what order, what could go wrong, and which tests prove it works. Requirement IDs (R-...) refer to spec section 1.

## 1. Files that change

Nothing exists yet apart from docs and course material, so almost every file is new. The `README.md` is the course's own guide and stays untouched.

### Repo root

| File | Change |
|---|---|
| `package.json` | New. npm workspace with `frontend`. Scripts `dev` (`concurrently` runs uvicorn and Vite), `seed`, `test` (Vitest, then pytest, then Playwright, stopping at the first failure). Dev dependencies `concurrently`, `@playwright/test` |
| `pyproject.toml`, `uv.lock` | New. Python 3.12. Dependencies `fastapi`, `uvicorn`, `sqlalchemy`, `pydantic`. Dev dependencies `pytest`, `httpx` |
| `playwright.config.ts` | New. Chrome channel, 1440x900, `workers: 1`, two `webServer` entries on ports 8001 and 5174 with a temp `ACCOUNTABLE_DB` and `ACCOUNTABLE_TEST=1` |
| `.gitignore` | Add `data/`, `node_modules/`, `.venv/`, `test-results/`, `playwright-report/`, `frontend/dist/` |
| `data/` | Created at runtime. Holds `accountable.db`. Git-ignored |

### Backend (`backend/`)

| File | Contents |
|---|---|
| `backend/__init__.py`, `backend/app/__init__.py` | Package markers |
| `backend/app/db.py` | Engine from `ACCOUNTABLE_DB` (default `data/accountable.db`), `PRAGMA foreign_keys=ON` on connect, metadata, connection dependency, refusal to run test mode against the dev file |
| `backend/app/tables.py` | Core `Table`s for organizations, contacts, deals, activities, events, with checks and indexes (spec 2.2) |
| `backend/app/stages.py` | Stage order, default probabilities, `is_open()`, `is_late(deal, today)` |
| `backend/app/schemas.py` | Pydantic create, update and response models. Email and website rules. The `{"detail": [{field, message}]}` 422 shape |
| `backend/app/services/deals.py` | Create and update with stage-change rules (R-STG-1 to R-STG-7), `furthest_stage`, `move(deal, stage, position)` with renumbering |
| `backend/app/services/timeline.py` | Activities and events merged newest first, with the text for each event |
| `backend/app/services/dashboard.py` | KPIs, 12 months, funnel, pipeline segments, follow-ups, recent activity, all taking `today` |
| `backend/app/services/pipeline.py` | Columns, the 90-day window for Won and Lost, column and board totals |
| `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py`, `dashboard.py` | Endpoints from spec 2.4, including each `delete-preview` and `timeline` |
| `backend/app/routers/test_support.py` | `POST /api/test/reset`, mounted only when `ACCOUNTABLE_TEST=1` |
| `backend/app/seed.py` | Deterministic sample data relative to today, `--reset` entry point |
| `backend/app/main.py` | App, routers, CORS for localhost, create-and-seed on startup when the file is new |
| `backend/tests/conftest.py`, `factories.py` | Temp database per test, `TestClient`, small builders for each record |
| `backend/tests/test_*.py` | Listed under Proof |

### Frontend (`frontend/`)

| File | Contents |
|---|---|
| `frontend/package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html` | Vite React TS app. `/api` proxy whose target comes from an env var (8000 for dev, 8001 for e2e). Vitest config with `jsdom` |
| `frontend/src/main.tsx`, `App.tsx` | Router, `QueryClientProvider`, `AppShell`, the eight routes |
| `frontend/src/theme/tokens.css`, `global.css` | Brand tokens from spec 2.6 and base styles. `@fontsource` imports. The only place hex values appear |
| `frontend/src/api/client.ts` | Typed fetch wrapper that turns 422s into field errors |
| `frontend/src/api/organizations.ts`, `contacts.ts`, `deals.ts`, `activities.ts`, `pipeline.ts`, `dashboard.ts` | Query and mutation hooks with the cache invalidation in spec 2.5. The optimistic move lives in `pipeline.ts` |
| `frontend/src/lib/format.ts`, `stages.ts`, `validation.ts` | Money and date formatting, stage rules, Zod schemas |
| `frontend/src/components/` | `AppShell` (floating top bar), `PageHeader`, `DataTable`, `RecordForm` and field components, `DealForm`, `ActivityForm`, `ConfirmDelete`, `Timeline`, `StagePill`, `StatusPill`, `Money`, `LateBadge`, `EmptyState`, `Toast`, `Dialog` |
| `frontend/src/components/charts/` | `RevenueLine`, `WonLostBars` (Recharts), `SalesFunnel` (SVG trapezoids), `PipelineDonut`, `StageBar` (pipeline summary) |
| `frontend/src/pages/` | `Dashboard`, `Organizations`, `OrganizationDetail`, `Contacts`, `ContactDetail`, `Deals`, `DealDetail`, `Pipeline` (with `PipelineColumn` and `DealCard`) |
| `frontend/src/test/setup.ts` | Testing Library matchers, `ResizeObserver` stub for Recharts, fetch mock helper |
| `frontend/src/**/*.test.ts(x)` | Listed under Proof |

### End-to-end (`e2e/`)

| File | Contents |
|---|---|
| `e2e/fixtures.ts` | Fails a test on `console.error` or `pageerror`. Resets the database before each file. A `dragCard()` helper using `page.mouse` steps |
| `e2e/*.spec.ts` | Listed under Proof |

### Docs

| File | Change |
|---|---|
| `docs/STATUS.md` | Updated after each step below. Gains a "How to run" section (`npm install`, `uv sync`, `npm run dev`, `npm run seed`, `npm test`) and, at the end, the result of the manual check |
| `docs/spec.md` | Only if the build turns up a gap. Any change is noted in `STATUS.md` |

## 2. Order of work

Each step ends with its tests passing and a commit. The backend comes first because every screen depends on it, and its rules are easiest to prove with pytest.

Under each step, **Builds** lists the requirements the step works on, and **Delivers** lists the requirements that are finished end to end once the step is done, meaning working in the app and covered by tests. Most requirements are built on the backend in steps 2 to 7 and delivered when their screen is built in steps 8 to 12. Section 2.1 has the same information as a table, one row per requirement.

1. **Scaffold.** Root `package.json` with the workspace, `pyproject.toml` through `uv init` and `uv add`, a Vite React TS app in `frontend/`, `.gitignore`. A `/api/health` endpoint and a placeholder page. Check that `npm run dev` starts both on Windows and the proxy works. Wire `npm test` with one trivial test in each runner so the chain is proven early.
   - Builds: R-RUN-1.
   - Delivers: none.
2. **Database and tables.** `db.py`, `tables.py`, `stages.py`. The `conftest.py` fixture with a temp database. Tests for the pragma (a cascade actually happens) and the check constraints.
   - Builds: R-RUN-6 (the backend refuses the dev database in test mode), and the foreign keys behind R-DEL-2 to R-DEL-4.
   - Delivers: none.
3. **CRUD and validation.** Schemas and the routers for organizations, contacts, deals and activities, with list fields, detail payloads, `delete-preview`, and the 422 shape. `test_validation.py`, `test_crud.py`, `test_delete.py`.
   - Builds: R-REC-1 to R-REC-5, R-RUN-5, R-TBL-3 (create, update and delete endpoints), R-TBL-5 (status query), R-TBL-6 (list fields), R-DEL-1 to R-DEL-5, R-PAGE-1 to R-PAGE-3 (detail data), R-ACT-1 and R-ACT-4 (activity endpoints).
   - Delivers: none.
4. **Business rules.** `services/deals.py` and `services/timeline.py`: probability reset, events, auto-customer and its revert, close date on Won and Lost, `furthest_stage`. `test_stages.py`, `test_timeline.py`.
   - Builds: R-STG-1 to R-STG-7, R-ACT-2, R-ACT-3, R-PAGE-2 and R-PAGE-3 (timeline endpoints).
   - Delivers: none.
5. **Pipeline and moves.** `services/pipeline.py`, `GET /pipeline`, `POST /deals/{id}/move` with renumbering in one transaction. `test_pipeline.py`.
   - Builds: R-PIPE-1 to R-PIPE-5.
   - Delivers: none.
6. **Dashboard.** `services/dashboard.py` and its route, against a hand-built dataset with a fixed `today`. `test_dashboard.py`.
   - Builds: R-DASH-1 to R-DASH-9, R-ACT-5 (overdue and upcoming).
   - Delivers: none.
7. **Seed and startup.** `seed.py`, startup seeding, `npm run seed`, `/api/test/reset`. `test_seed.py`, `test_persistence.py`. At this point the API is complete and can be explored at `/docs`.
   - Builds: R-SEED-1 to R-SEED-6, R-RUN-3, R-RUN-4.
   - Delivers: R-SEED-1 to R-SEED-6, R-RUN-3, R-RUN-4. These have no screen of their own.
8. **Frontend foundation.** Tokens, fonts, `AppShell` with the top bar, routing, API client, `lib/` helpers and their Vitest tests. Playwright config, `e2e/fixtures.ts` and `smoke.spec.ts` against placeholder pages.
   - Builds: R-RUN-1, R-RUN-2, R-RUN-6 (Playwright's own database and ports).
   - Delivers: R-RUN-1, R-RUN-2, R-RUN-6.
9. **Tables and forms.** `DataTable`, `RecordForm`, `ConfirmDelete`, `Dialog`, then the three table pages and `DealForm`. Vitest for `DataTable`, `RecordForm`, `DealForm`. `organizations`, `contacts`, `deals`, `validation` specs.
   - Builds: R-REC-1 to R-REC-6, R-TBL-1 to R-TBL-6, R-DEL-1 to R-DEL-4, R-STG-1, R-STG-2 and R-STG-5 (stage and probability in the deal form), R-STG-6 (late marker in the table).
   - Delivers: R-REC-1 to R-REC-4, R-REC-6, R-TBL-1 to R-TBL-6, R-DEL-1 to R-DEL-4, R-STG-2, R-STG-5.
10. **Record pages and timelines.** The three detail pages, `Timeline`, `ActivityForm`, mark done. `activities.spec.ts`, `persistence.spec.ts`.
   - Builds: R-PAGE-1 to R-PAGE-4, R-ACT-1 to R-ACT-5, R-DEL-5, R-STG-3, R-STG-4 and R-STG-7 (entries in the timelines), R-RUN-5.
   - Delivers: R-PAGE-1 to R-PAGE-4, R-ACT-1 to R-ACT-4, R-DEL-5, R-STG-4, R-STG-7, R-RUN-5.
11. **Pipeline board.** Columns, cards, dnd-kit with pointer and keyboard sensors, optimistic move and rollback, add in column, summary panel. `Pipeline.test.tsx`, `pipeline.spec.ts`.
   - Builds: R-PIPE-1 to R-PIPE-9, R-REC-5 (a new deal starts at its column's stage), R-STG-1 (reset on drag), R-STG-6 (late marker on cards).
   - Delivers: R-PIPE-1 to R-PIPE-9, R-REC-5, R-STG-1, R-STG-6.
12. **Dashboard screen.** Today column, headline tiles, line and bar charts, funnel, donut, recent activity, built to match `final-dashboard.png`. `dashboard.spec.ts`.
   - Builds: R-DASH-1 to R-DASH-9, R-ACT-5 (marking done from the dashboard), R-STG-3 (stage changes in recent activity).
   - Delivers: R-DASH-1 to R-DASH-9, R-ACT-5, R-STG-3. Every requirement is now delivered.
13. **Polish against the mockups.** Screenshot the built dashboard and pipeline at 1440px with the same seed date as the mockups, compare side by side with the PNGs, and fix differences. Check 1024px. Empty states, focus styles, tooltips, no console warnings.
   - Builds: no new requirements. It delivers the look in spec 2.6 and 2.7 (success criterion 7).
14. **Acceptance.** Full `npm test` from a clean clone (`npm install`, `uv sync`). Then the manual check in spec 3.7, with the result recorded in `docs/STATUS.md`.
   - Builds: no new requirements. It confirms them all, and covers success criteria 7 and 8.

### 2.1 Requirements by step

**Backend** is the step that builds the rule or data in the API. **Screen** is the step or steps that show it in the app. **Delivered** is the step after which the requirement is finished end to end. A dash means there is nothing to build on that side.

| ID | Requirement | Backend | Screen | Delivered |
|---|---|---|---|---|
| R-RUN-1 | `npm run dev` starts both | 1 | 8 | 8 |
| R-RUN-2 | Works offline | - | 8 | 8 |
| R-RUN-3 | Creates and seeds a missing database | 7 | - | 7 |
| R-RUN-4 | `npm run seed` resets the data | 7 | - | 7 |
| R-RUN-5 | Changes are saved and survive a restart | 3 | 10 | 10 |
| R-RUN-6 | Tests use their own database | 2 | 8 | 8 |
| R-REC-1 | Required and invalid fields named | 3 | 9 | 9 |
| R-REC-2 | Email format | 3 | 9 | 9 |
| R-REC-3 | Value and probability limits | 3 | 9 | 9 |
| R-REC-4 | Website scheme, shown as a link | 3 | 9 | 9 |
| R-REC-5 | Defaults for new contacts and deals | 3 | 9, 11 | 11 |
| R-REC-6 | Contact suggestions in the deal form | - | 9 | 9 |
| R-STG-1 | Probability reset on stage change | 4 | 9, 11 | 11 |
| R-STG-2 | Hand-set probability kept | 4 | 9 | 9 |
| R-STG-3 | Stage-change entry | 4 | 10, 12 | 12 |
| R-STG-4 | Won makes the contact a customer | 4 | 10 | 10 |
| R-STG-5 | Close date set on Won or Lost | 4 | 9 | 9 |
| R-STG-6 | Late deals marked | 4 | 9, 11 | 11 |
| R-STG-7 | Customer status reverts | 4 | 10 | 10 |
| R-TBL-1 | Search | - | 9 | 9 |
| R-TBL-2 | Sort by heading | - | 9 | 9 |
| R-TBL-3 | Add, edit and delete actions | 3 | 9 | 9 |
| R-TBL-4 | Row opens the record page | - | 9 | 9 |
| R-TBL-5 | Contact status filter | 3 | 9 | 9 |
| R-TBL-6 | Table columns | 3 | 9 | 9 |
| R-DEL-1 | Confirm with linked-record counts | 3 | 9 | 9 |
| R-DEL-2 | Organization delete keeps links | 3 | 9 | 9 |
| R-DEL-3 | Contact delete rules | 3 | 9 | 9 |
| R-DEL-4 | Deal delete rules | 3 | 9 | 9 |
| R-DEL-5 | Activity delete | 3 | 10 | 10 |
| R-PAGE-1 | Organization page | 3 | 10 | 10 |
| R-PAGE-2 | Contact page | 3, 4 | 10 | 10 |
| R-PAGE-3 | Deal page | 3, 4 | 10 | 10 |
| R-PAGE-4 | Edit and delete on pages | - | 10 | 10 |
| R-ACT-1 | Log an activity from a contact or deal | 3 | 10 | 10 |
| R-ACT-2 | Timeline newest first | 4 | 10 | 10 |
| R-ACT-3 | Activity in both timelines | 4 | 10 | 10 |
| R-ACT-4 | Edit and delete activities, not system entries | 3 | 10 | 10 |
| R-ACT-5 | Follow-ups, overdue and upcoming, mark done | 6 | 10, 12 | 12 |
| R-PIPE-1 | Six columns, 90-day Won and Lost | 5 | 11 | 11 |
| R-PIPE-2 | Card contents | 5 | 11 | 11 |
| R-PIPE-3 | Drag changes stage | 5 | 11 | 11 |
| R-PIPE-4 | Drop anywhere, order kept | 5 | 11 | 11 |
| R-PIPE-5 | Column and board totals | 5 | 11 | 11 |
| R-PIPE-6 | Optimistic update and rollback | - | 11 | 11 |
| R-PIPE-7 | Add deal in a column | - | 11 | 11 |
| R-PIPE-8 | Click opens the deal | - | 11 | 11 |
| R-PIPE-9 | Keyboard moves | - | 11 | 11 |
| R-DASH-1 | Headline figures | 6 | 12 | 12 |
| R-DASH-2 | Revenue line chart | 6 | 12 | 12 |
| R-DASH-3 | Won and lost bar chart | 6 | 12 | 12 |
| R-DASH-4 | Sales funnel | 6 | 12 | 12 |
| R-DASH-5 | Pipeline visual | 6 | 12 | 12 |
| R-DASH-6 | Follow-ups list | 6 | 12 | 12 |
| R-DASH-7 | Recent activity | 6 | 12 | 12 |
| R-DASH-8 | Months counted by close date | 6 | 12 | 12 |
| R-DASH-9 | Figures computed on each view | 6 | 12 | 12 |
| R-SEED-1 to R-SEED-6 | Sample data | 7 | - | 7 |

## 3. Risks

| Risk | Why it matters | How we handle it |
|---|---|---|
| Dragging in Playwright | dnd-kit ignores the synthetic events from `dragTo`, so drag tests can be flaky or pass without moving anything | A `dragCard()` helper with mouse down, several small moves and up, then assert on the stage via the API, not just the DOM. One test uses the keyboard sensor as a second route |
| "Today" and time zones | Late deals, overdue follow-ups, "this month" and the 90-day window all hinge on the date. Server local time, UTC timestamps and the browser's date can disagree around midnight or month ends | One source of today: the server's local date, passed as `today` into every service. The frontend shows server-computed flags (`is_late`, overdue) rather than recomputing them. pytest pins `today`, including the last and first day of a month |
| Tests touching dev data | The spec forbids it (R-RUN-6), and a wrong env var would silently wipe real work | `ACCOUNTABLE_DB` is required in test mode, and the backend refuses to start with `ACCOUNTABLE_TEST=1` if the path is the dev file. Playwright uses separate ports, so it can run beside `npm run dev` |
| SQLite foreign keys off by default | The delete rules (R-DEL-2 to R-DEL-4) depend on `ON DELETE` actions, which SQLite ignores without the pragma | Set the pragma in a connect event listener. A test proves a cascade happens |
| Position renumbering | Concurrent or partial updates could leave gaps or duplicate positions, and cards would jump after a refresh | Renumber the source and target columns in one transaction. Tests assert positions are exactly `0..n-1` after every kind of move |
| The 90-day window and positions | Won and Lost show only some of their deals, so a position on the board isn't the same as a position in the stage | Store positions over the whole stage. Translate a drop index in the visible list into a stage position on the server, and test a drop into a Won column that has hidden older deals |
| Optimistic updates out of sync | Column totals could show the optimistic state while a refetch arrives with old data, or a rollback could miss the totals | Cancel in-flight pipeline queries before the optimistic write. Recompute totals from the cached cards, not from cached totals. Vitest covers update and rollback |
| Customer revert edge cases (R-STG-7) | Several conditions must all hold: the win made them a customer, they are still one, no other won deal. Easy to get subtly wrong | One function in `services/deals.py`, driven by the `became_customer` event. A test for each condition, plus win, revert and win again |
| Seed that drifts with the calendar | Dates are relative to the day it runs, so a month boundary could leave "won this month" at zero or push a deal out of the 90-day window | Build the seed so each required case is placed at a fixed offset that holds on any day (for example a won deal closed today). `test_seed.py` runs the seed with several pinned dates, including the 1st and 31st |
| Recharts in jsdom | Recharts needs `ResizeObserver` and real sizes, so Vitest renders can be empty or throw | Stub `ResizeObserver` in the test setup, and keep chart logic (data shaping) in plain functions that are unit tested. Rendering is checked by Playwright |
| Funnel shape in Recharts | Recharts' `FunnelChart` can't draw the side labels in the mockup | Draw it as a small SVG component, as the spec allows, with the geometry in a tested function |
| Spec and mockup differences | R-DASH-5 describes a bar segment per stage that links to the pipeline, while the target dashboard shows a donut. R-DASH-1 lists five figures and the design shows four tiles | Follow the spec's rule that the mockups win on looks and the spec on behavior: the donut is the pipeline visual and links to `/pipeline`, and the overdue count shows on the Overdue badge and in the deals-won tile. Note the reading in `STATUS.md` |
| Windows and cross-platform scripts | Shell syntax in npm scripts (env vars, `&&`, paths) breaks on Windows or Mac | Keep scripts free of shell syntax. Set env vars in `playwright.config.ts` and Python code, not in script strings. Run `npm run dev` and `npm test` on Windows during step 1, not at the end |
| Offline use (R-RUN-2) | A CDN font or icon would break the app with no internet | Fonts from `@fontsource`, icons from `lucide-react`, nothing fetched from outside. The smoke test fails on any request that leaves localhost |
| Looks drift from the mockups | Building screen by screen, it's easy to end up close but not right | Reuse the mockups' measurements and CSS directly where possible, and do the side-by-side comparison in step 13 rather than relying on memory |

## 4. Proof

The MVP is done when `npm test` passes from a clean clone and the manual check in spec 3.7 is recorded in `docs/STATUS.md`. Each test names the requirement IDs it covers so `grep R-...` finds it.

### Backend unit tests (pytest, `backend/tests/`)

| File | Proves |
|---|---|
| `test_validation.py` | Required fields for each record and the field names in the error (R-REC-1); email format (R-REC-2); value is a whole number of dollars, 0 or more, and probability 0 to 100 (R-REC-3); `https://` added to a website without a scheme (R-REC-4); new contacts are leads and new deals start at New, or at the given stage (R-REC-5); an activity needs a contact or a deal; the 422 shape |
| `test_crud.py` | Create, read, update and delete for each resource; 404 for a missing record; `contact_count`, `open_deal_count`, `open_value`, `organization_name`, `is_late` in the lists; detail payloads include linked records (R-PAGE-1 to R-PAGE-3) |
| `test_db.py` | Foreign keys are on; check constraints reject bad stages, statuses and an activity with no links |
| `test_stages.py` | Probability reset on a stage change (R-STG-1); a hand-set probability survives other edits (R-STG-2); a stage-change event with the right text (R-STG-3); Won makes the contact a customer with an event, and doesn't when they already are (R-STG-4); close date set to today on Won or Lost when empty or in the future, kept when in the past (R-STG-5); `is_late` the day before, on and after the close date, and never for closed deals (R-STG-6); revert on leaving Won, not when another win exists, not when the status was changed since, and win-revert-win (R-STG-7); `furthest_stage` only moves forward |
| `test_delete.py` | Deleting an organization clears links on its contacts and deals (R-DEL-2); deleting a contact clears deals' main contact and deletes its activities, including shared ones (R-DEL-3); deleting a deal deletes its activities and events (R-DEL-4); deleting an activity removes it from both timelines (R-DEL-5); each `delete-preview` count (R-DEL-1) |
| `test_timeline.py` | Activities and events merged newest first (R-ACT-2); an activity linked to both shows in both (R-ACT-3); follow-up overdue versus upcoming at the day boundary (R-ACT-5) |
| `test_pipeline.py` | Six columns in order; Won and Lost limited to the last 90 days (R-PIPE-1); moves within and between columns, past the end, and into a column with hidden older deals, with positions exactly `0..n-1` (R-PIPE-4); a move runs the stage rules (R-PIPE-3); column totals over shown deals and board totals over open deals only (R-PIPE-5) |
| `test_dashboard.py` | With a fixed `today` and a hand-built dataset: each headline figure (R-DASH-1); 12 months, oldest first, empty months zero, counted by close date (R-DASH-2, R-DASH-3, R-DASH-8); funnel by `furthest_stage` with Won counted at Negotiation (R-DASH-4); open pipeline segments (R-DASH-5); overdue oldest first then the next 7 days, done ones left out (R-DASH-6); recent activity limited to 10, newest first, events included (R-DASH-7); a change shows on the next call (R-DASH-9) |
| `test_seed.py` | Counts within range (R-SEED-1); every status and stage, late deals (R-SEED-2); events match stages, winners' contacts are customers, closed deals both inside and outside 90 days (R-SEED-3); overdue, this-week and done follow-ups (R-SEED-4); same data on two runs, and the cases hold for several pinned dates (R-SEED-5); some records with no organization (R-SEED-6) |
| `test_persistence.py` | Data written through one engine is read through a new one on the same file (R-RUN-5); `--reset` restores the sample data (R-RUN-4); a missing file is created and seeded on startup (R-RUN-3); test mode refuses the dev database path (R-RUN-6) |

### Frontend unit tests (Vitest, `frontend/src/`)

| File | Proves |
|---|---|
| `lib/format.test.ts` | `$48,000`, `$48k`, `$1.2M`, zero and rounding; dates and relative times ("6d late", "in 2 days") |
| `lib/stages.test.ts` | Stage order, default probabilities, open and closed, stage colors in the brand's order |
| `lib/validation.test.ts` | Each Zod schema accepts valid input and gives the expected message per invalid field (R-REC-1 to R-REC-3) |
| `components/DataTable.test.tsx` | Search across shown text columns ignoring case; sort by heading, reverse, arrow shown; status filter combined with search (R-TBL-1, R-TBL-2, R-TBL-5) |
| `components/RecordForm.test.tsx` | Errors show beside their fields, the first invalid field gets focus, server 422 errors map to fields (R-REC-1) |
| `components/DealForm.test.tsx` | Contacts at the chosen organization listed first, any contact can still be picked, picking a contact fills an empty organization (R-REC-6); changing stage shows the new default probability (R-STG-1) |
| `components/ConfirmDelete.test.tsx` | The dialog names the record and shows the counts from `delete-preview`; Cancel is the default (R-DEL-1) |
| `components/charts/SalesFunnel.test.tsx` | Segment widths follow the values, the last segment tapers, and the carried-over percentages are right (R-DASH-4) |
| `pages/Pipeline.test.tsx` | A drop updates column and board totals at once, and a failed move rolls back with a message (R-PIPE-5, R-PIPE-6) |

### End-to-end tests (Playwright, `e2e/`)

All run in the installed Chrome at 1440x900 against their own database, and fail on any console error.

| File | Proves |
|---|---|
| `smoke.spec.ts` | The app opens on the dashboard with sample data; every nav item opens its page; no request leaves localhost (R-RUN-1, R-RUN-2) |
| `organizations.spec.ts` | Add, search, sort, edit and delete; the organization page lists its contacts and deals; deleting keeps them with no organization (R-TBL, R-PAGE-1, R-DEL-2) |
| `contacts.spec.ts` | The same table actions; the status filter; the contact page shows its organization, deals and timeline; deleting keeps its deals and removes its activities (R-TBL-5, R-PAGE-2, R-DEL-3) |
| `deals.spec.ts` | The same table actions; a late deal is marked; changing stage in the form resets probability; the deal page links to its organization and contact; deleting removes its activities from the contact's timeline (R-STG-1, R-STG-6, R-PAGE-3, R-DEL-4) |
| `validation.spec.ts` | Each form refuses to save without required fields and names them; a bad email; an activity with no contact or deal (R-REC-1, R-REC-2) |
| `activities.spec.ts` | Log from a deal and link a contact, shows in both timelines; edit and delete; add a follow-up, see it on the dashboard, mark it done, it disappears (R-ACT-1 to R-ACT-5, R-DASH-6) |
| `pipeline.spec.ts` | Drag between columns changes stage, probability and totals at once, and the deals table agrees; drag within a column holds after refresh; move a card with the keyboard; add a deal from a column; click a card opens the deal; win a deal makes the contact a customer, moving it back reverts them; stage-change entry in the timeline; Won and Lost show only the last 90 days (R-PIPE-1 to R-PIPE-9, R-STG-3, R-STG-4, R-STG-7) |
| `dashboard.spec.ts` | Line chart, bar chart, funnel and pipeline visual render; headline figures match `/api/dashboard`; the pipeline visual links to `/pipeline`; winning a deal updates "won this month"; a new follow-up appears (R-DASH-1 to R-DASH-9) |
| `persistence.spec.ts` | Changes survive a reload (R-RUN-5) |

### Beyond the tests

- The manual acceptance check in spec 3.7, done in Chrome with the console open, covering success criteria 7 and 8.
- A side-by-side comparison of the built dashboard and pipeline with `docs/mockups/final-dashboard.png` and `final-pipeline.png` at 1440px, and a check at 1024px.
