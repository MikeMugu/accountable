# Platform

How Accountable runs, how it is built, and its sample data. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

### Running the app

- **R-RUN-1** `npm run dev` starts the backend and the frontend together on Mac, Linux and Windows. It prints the URL to open, which is `http://localhost:5173`.
- **R-RUN-2** The app needs no internet connection. Fonts, icons and libraries are bundled with the app, not loaded from a CDN.
- **R-RUN-3** If the database file is missing, the backend creates it and fills it with the sample data when it starts.
- **R-RUN-4** `npm run seed` deletes all data and reloads the sample data.
- **R-RUN-5** Every change is saved in the database as soon as it is made. It survives a browser refresh and a restart of the app. The one exception is the light or dark choice, which is a display preference kept in the browser (R-THEME-3).
- **R-RUN-6** The tests use their own database file and never read or write the dev database.

### Sample data

- **R-SEED-1** About 15 organizations in at least 6 industries, 40 contacts, 30 deals and 80 activities.
- **R-SEED-2** Contacts at every status. Deals at every stage, including deals won and lost spread over the past 12 months, open deals expected to close in the coming months, and 3 to 4 late deals.
- **R-SEED-3** The stage-change entries match each deal's history. Contacts with a won deal are customers. Some won and lost deals closed more than 90 days ago, so the pipeline's 90-day window and the full Deals table both have something to show.
- **R-SEED-4** Some follow-ups are overdue, some are due this week, and some are done.
- **R-SEED-5** Dates are set relative to the day the seed runs, so the data always looks current. The seed is deterministic, with a fixed random seed, so the tests can rely on it.
- **R-SEED-6** A handful of contacts and deals have no organization, so empty links show up in the app.

## Design

### Architecture

```
browser  --HTTP-->  Vite dev server :5173  --/api proxy-->  FastAPI :8000  -->  SQLite (data/accountable.db)
```

- **Frontend** (`frontend/`, npm workspace): a single-page React app. It talks only to `/api/*`, and Vite proxies those calls to the backend in development.
- **Backend** (`backend/`): FastAPI app, run as `uv run python -m uvicorn backend.app.main:app` (through `python -m` because Windows Application Control can block the `uvicorn.exe` launcher). It uses SQLAlchemy Core tables and queries, with no ORM sessions and no raw SQL. Pydantic models validate the requests.
- **Database**: one SQLite file. Its path comes from the `ACCOUNTABLE_DB` environment variable and defaults to `data/accountable.db`, which is git-ignored. The tests set `ACCOUNTABLE_DB` to a temporary file. `config.py` turns the path into a SQLAlchemy database URL, and the rest of the code only sees that URL, so moving to Postgres (Supabase) later is a change to the config. Foreign keys are turned on with `PRAGMA foreign_keys=ON` for each connection, in `db.py`, the only file that knows the database is SQLite.
- **Root scripts** (`package.json`):
  - `dev`: runs uvicorn with `--reload` and `npm -w frontend run dev` through `concurrently`.
  - `seed`: runs `uv run python -m backend.app.seed --reset`.
  - `test`: runs `test:web` (Vitest), `test:api` (pytest) and `test:e2e` (Playwright) one after another. All three always run, so one failing runner doesn't hide another's results, and it exits non-zero if any fails.
  - `gen:api`: writes the backend's OpenAPI schema to `frontend/src/api/openapi.json` (`uv run python -m backend.app.export_openapi`), then generates the TypeScript types in `frontend/src/api/schema.d.ts` with `openapi-typescript`. Both files are committed. Run it after any change to the API.

### Libraries

| Need | Library |
|---|---|
| Routing | React Router |
| Server data and caching | TanStack Query |
| Tables (sort, filter) | TanStack Table v9, with its features and sort functions set up once in `ui/tableFeatures.ts` |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Forms and validation | React Hook Form with Zod |
| Dialogs, menus, select, checkbox | Radix UI primitives |
| Icons | lucide-react |
| Dates | date-fns |
| API types, generated from the backend's OpenAPI schema | openapi-typescript |
| Fonts (the brand's Google Fonts, bundled so they work offline) | `@fontsource` packages |
| Backend | FastAPI, SQLAlchemy Core, Pydantic, uvicorn |
| Formatting and linting | Prettier and ESLint (typescript-eslint, React Hooks and jsx-a11y recommended rules); ruff |
| Type checking | tsc; ty |
| Coverage | `@vitest/coverage-v8`; pytest-cov |
| Secret scanning | gitleaks, installed separately and set up in `.gitleaks.toml` |

### Data model conventions

All ids are integer primary keys. Times are stored as ISO 8601 text: dates as `YYYY-MM-DD` and times as UTC `YYYY-MM-DDTHH:MM:SSZ`. Every table has `created_at` and `updated_at`.

Each table's columns are in the file for its area.

- Indexes: `contacts(organization_id)`, `deals(organization_id)`, `deals(contact_id)`, `deals(stage, position)`, `activities(contact_id)`, `activities(deal_id)`, `activities(follow_up_date)`, `events(deal_id)`, `events(contact_id)`.

### Backend layout

```
backend/
  app/
    main.py            FastAPI app, routers, CORS for localhost, startup seeding,
                       service errors turned into 404 and 422 responses
    config.py          the only place that reads environment variables:
                       database_url (from ACCOUNTABLE_DB), test_mode (ACCOUNTABLE_TEST)
    db.py              engine from config.database_url, metadata, SQLite pragma
    deps.py            FastAPI dependencies: get_conn (one connection and
                       transaction per request), get_today (the server's local date)
    tables.py          SQLAlchemy Core Table definitions
    schemas.py         Pydantic request and response models
    stages.py          stage order, defaults, is_open(), is_late()
    services/          organizations.py, contacts.py, activities.py,
                       deals.py (stage change, win, revert, move), pipeline.py,
                       timeline.py, dashboard.py, common.py (shared query helpers),
                       errors.py (NotFound, Invalid)
    routers/           organizations.py, contacts.py, deals.py, activities.py,
                       pipeline.py, dashboard.py, testing_reset.py
    seed.py            deterministic sample data, `--reset`
    export_openapi.py  writes app.openapi() to a file, for `npm run gen:api`
  tests/               pytest, one temp database per test, factories.py builders
```

Each layer has one job:

- **Routers** deal with HTTP only. They validate the request with a schema, call one service function and return its result. They never import `tables.py` or build a query.
- **Services** hold every database query and every business rule. Each function takes a connection, and `today` where the date matters, and returns plain data. All business rules live here, so they behave the same whether a change comes from the form or from the board. That covers changing stage, resetting probability, logging events, promoting the contact to customer and reverting it, setting the close date and keeping `furthest_stage` up to date.
- **`deps.py`** is where a request gets its connection and its date. Tests override `get_today` to pin the date.
- **`testing_reset.py`** holds `POST /api/test/reset` and is only mounted in test mode. Its name doesn't start with `test_`, so pytest never collects it as a test file.

`tables.py` and `schemas.py` are single files while the product is only a CRM. When the first module beyond the CRM arrives (for example invoicing), they are split by area, and the services and routers follow the same split.

### API conventions

All paths start with `/api`. The API sends and receives JSON. Invalid input gets a `422` response with `{"detail": [{"field": "email", "message": "Enter a valid email address"}]}`, and a missing record gets a `404`.

Each area's endpoints are listed in its own file. These two belong to no area:

| Method and path | Purpose |
|---|---|
| `GET /health` | Liveness check, used by the end-to-end tests to know the backend is up |
| `POST /test/reset` | Reseeds the database. Only exists when `ACCOUNTABLE_TEST=1`, for the end-to-end tests |

### Frontend layout

```
frontend/src/
  main.tsx, App.tsx       router, QueryClientProvider, routes
  AppShell.tsx            floating top bar and page frame (knows the nav items),
                          with the ThemeToggle
  api/                    client.ts (fetch wrapper, 422s to field errors),
                          hooks.ts (query client, shared query and save/delete hooks),
                          types.ts (named types from the schema),
                          openapi.json and schema.d.ts (generated, never edited)
  ui/                     generic building blocks with no CRM knowledge:
                          common.tsx (PageHeader, Money, EmptyState, Loading),
                          DataTable, SearchInput, Dialog, ConfirmDelete,
                          RecordActions, Toast, ThemeToggle, form/ (RecordForm and fields)
  features/
    organizations/        OrganizationsPage, OrganizationDetail, OrganizationForm,
                          columns.tsx, describe.ts (delete dialog text), api.ts
    contacts/             ContactsPage, ContactDetail, ContactForm, StatusPill,
                          columns.tsx, describe.ts, api.ts
    deals/                DealsPage, DealDetail, DealForm, StagePill (with LateBadge),
                          columns.tsx, describe.ts, api.ts
    activities/           Timeline, ActivityForm, icons.tsx, api.ts
    pipeline/             PipelinePage, PipelineColumn, DealCard, StageBar,
                          board.ts (move logic), pipeline.css,
                          api.ts (with the optimistic move)
    dashboard/            DashboardPage, TodayPanel, KpiTiles, RecentActivity,
                          charts/ (RevenueLine, WonLostBars, SalesFunnel, PipelineDonut),
                          dashboard.css, api.ts
  lib/                    format.ts (money, dates), stages.ts, validation.ts (Zod),
                          theme.ts (read, save and apply the light or dark mode)
  theme/                  tokens.css (brand and role tokens, both modes), global.css
  test/                   setup.ts, render.tsx, fetchMock.ts (Vitest helpers)
```

Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id` and `/pipeline`.

The code is grouped by feature, so a new area of the product (for example invoices) is a new folder under `features/` and touches little else.

- **`ui/`** never imports from `features/`. If a component needs to know about deals or contacts, it belongs in a feature.
- **A feature** holds its pages, forms, table columns and its TanStack Query hooks (`api.ts`). It may use components from another feature, such as the deal page using `activities/Timeline`.
- **`lib/`** holds plain functions with no React, so they are easy to unit test.
- **`api/`** is the only place that calls `fetch`. Request and response types come from `schema.d.ts`, which `npm run gen:api` generates from the backend, so the two can't drift apart unnoticed.

- After each change, TanStack Query refetches the data it affects. For example, moving a deal refetches the pipeline, deals, dashboard, the deal itself and its contact.
- Forms open in a dialog over the current page, so creating or editing never loses your place. The URL doesn't change for a dialog.
- The table, form and delete components in `ui/` are shared across the three record types, and each feature defines only its columns and form fields.

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_db.py` | Foreign keys are on; activities cascade with their contact; check constraints reject bad rows |
| `test_seed.py` | Record counts within range; every status and stage present; won and lost deals spread over the past months, some older than 90 days; late deals; overdue, due-this-week and done follow-ups; events consistent with stages; winners' contacts are customers; reseeding twice gives the same data, every timestamp comes from the seed date, never the clock, and nothing is dated later than the start of the seed day, so no sample entry can be ahead of the clock (R-SEED-1 to R-SEED-6) |
| `test_openapi.py` | The committed `frontend/src/api/openapi.json` matches the backend's current schema, so `npm test` fails if someone changed the API without running `npm run gen:api` |
| `test_persistence.py` | Data written through one engine can be read through a new engine on the same file, which stands in for a restart (R-RUN-5); `seed --reset` wipes changes and restores the sample data (R-RUN-4); a missing file is created and seeded on startup (R-RUN-3) |

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `lib/format.test.ts`: full and short money (`$48,000`, `$48k`, `$1.2M`), dates and relative times.

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `smoke.spec.ts` | The app opens on the dashboard, and every nav item opens its page with sample data and no console errors |
| `layout.spec.ts` | In a 1024px window with scrollbars shown, the dashboard, the pipeline, the three lists and a record of each kind have no sideways scrolling |
| `persistence.spec.ts` | Changes survive a page reload |
