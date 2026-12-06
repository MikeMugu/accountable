# Platform

How Accountable runs, on this computer and on the web, how it is built, and its sample data. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

### Running the app

- **R-RUN-1** `npm run dev` starts the backend and the frontend together on Mac, Linux and Windows. It prints the URL to open, which is `http://localhost:5173`. It keeps the data in the local SQLite file and signs people in through Supabase Auth.
- **R-RUN-2** Fonts, icons and libraries are bundled with the app, not loaded from a CDN. The app needs an internet connection only to reach Supabase: for signing in, and for the database when it runs as built (R-DEPLOY). The tests need no connection.
- **R-RUN-3** When the backend starts, it brings the database up to date with the migrations. If the database has no data, it then fills it with the sample data. A missing SQLite file is created first.
- **R-RUN-4** `npm run seed` deletes all data in the local SQLite file and reloads the sample data. It only ever works on a SQLite file: given a Postgres address it refuses and changes nothing, so it can never wipe the team's data.
- **R-RUN-5** Every change is saved in the database as soon as it is made. It survives a browser refresh and a restart of the app. The one exception is the theme, a display preference kept in the browser (R-THEME-3). Changes made by other people show when a screen is next shown or refreshed (R-DASH-9). If two people change the same record, the later save wins.
- **R-RUN-6** The tests use their own database file and never read or write the dev database or Supabase.
- **R-RUN-7** The settings live in `.env` at the repo root, which is git-ignored: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `DATABASE_URL`. `.env.example` lists them with placeholder values and says where to find each one in Supabase. If a setting the app needs is missing, the backend stops at startup with a message naming it. `npm run dev` needs the two Supabase settings, and `npm start` needs all three.

### Running on the web

- **R-DEPLOY-1** The app runs on Render's free plan as one web service, at its `onrender.com` address. FastAPI serves the built frontend and the API from the same address.
- **R-DEPLOY-2** As built, the app keeps its data in Postgres on Supabase, through `DATABASE_URL`. A new Supabase database starts with the sample data (R-RUN-3).
- **R-DEPLOY-3** `render.yaml` describes the service: its build and start commands, its health check and the names of its settings. The values of the Supabase settings are entered in Render's dashboard, never written in the file.
- **R-DEPLOY-4** `npm run build` builds the frontend, and `npm start` runs the built app the way Render runs it: one server on `http://localhost:8000` (or the `PORT` Render sets) using `DATABASE_URL`. Running both on this computer gives the same app as on Render, signed in against Supabase.
- **R-DEPLOY-5** Any address that isn't under `/api` and isn't a built file gets the app's `index.html`, so a link to a record's page works when opened directly or refreshed.
- **R-DEPLOY-6** In Postgres, row-level security is on for every table, with no policies, so Supabase's Data API can't read or write any data with the publishable key. The backend connects as the tables' owner, which row-level security doesn't apply to. Every migration that adds a table turns it on for that table.

### Sample data

- **R-SEED-1** About 15 organizations in at least 6 industries, 40 contacts, 30 deals and 80 activities.
- **R-SEED-2** Contacts at every status. Deals at every stage, including deals won and lost spread over the past 12 months, open deals expected to close in the coming months, and 3 to 4 late deals.
- **R-SEED-3** The stage-change entries match each deal's history. Contacts with a won deal are customers. Some won and lost deals closed more than 90 days ago, so the pipeline's 90-day window and the full Deals table both have something to show.
- **R-SEED-4** Some follow-ups are overdue, some are due this week, and some are done.
- **R-SEED-5** Dates are set relative to the day the seed runs, so the data always looks current. The seed is deterministic, with a fixed random seed, so the tests can rely on it.
- **R-SEED-6** A handful of contacts and deals have no organization, so empty links show up in the app.
- **R-SEED-7** Every sample record is added by the "Sample data" user (R-WHO-5).

## Design

### Architecture

```
npm run dev:
  browser --> Vite dev server :5173 --/api proxy--> FastAPI :8000 --> SQLite (data/accountable.db)
     \--> Supabase Auth (sign-in)

npm start, and on Render:
  browser --> FastAPI :8000 (built frontend and /api) --> Postgres on Supabase (DATABASE_URL)
     \--> Supabase Auth (sign-in)
```

- **Frontend** (`frontend/`, npm workspace): a single-page React app. It talks only to `/api/*` and to Supabase Auth. In development Vite proxies `/api` to the backend; when built, the backend serves the files from `frontend/dist`.
- **Backend** (`backend/`): FastAPI app, built by `create_app()` and run as `uv run python -m uvicorn backend.app.main:create_app --factory` (through `python -m` because Windows Application Control can block the `uvicorn.exe` launcher). It uses SQLAlchemy Core tables and queries, with no ORM sessions and no raw SQL. Pydantic models validate the requests. Every route but those in R-AUTH-4 needs a signed-in person (`users.md`).
- **Database**: a SQLite file for `npm run dev`, `npm run seed` and the tests; Postgres on Supabase for `npm start` and Render. `config.py` decides which: test mode and `npm run dev` use the SQLite path from `ACCOUNTABLE_DB` (default `data/accountable.db`, git-ignored), and only `npm start` uses `DATABASE_URL`. The rest of the code only sees the resulting SQLAlchemy URL. `db.py` is the only file that knows which kind of database it is talking to: it turns on `PRAGMA foreign_keys=ON` for each SQLite connection and sets up the Postgres connection pool. Times stay ISO 8601 text on both, so queries behave the same.
- **Migrations**: the schema is built and changed only by versioned migrations in `backend/migrations/`, run by the backend when it starts (R-RUN-3), on SQLite and Postgres alike. A change to `tables.py` comes with a migration, and a test checks that the migrations produce exactly the tables in `tables.py`.
- **Root scripts** (`package.json`):
  - `dev`: runs uvicorn with `--reload` and `npm -w frontend run dev` through `concurrently`.
  - `seed`: runs `uv run python -m backend.app.seed --reset` against the SQLite file (R-RUN-4).
  - `build`: builds the frontend into `frontend/dist`.
  - `start`: runs uvicorn without `--reload`, serving `frontend/dist` and the API, using `DATABASE_URL`. Render runs this.
  - `test`: runs `test:web` (Vitest), `test:api` (pytest) and `test:e2e` (Playwright) one after another. All three always run, so one failing runner doesn't hide another's results, and it exits non-zero if any fails.
  - `gen:api`: writes the backend's OpenAPI schema to `frontend/src/api/openapi.json` (`uv run python -m backend.app.export_openapi`), then generates the TypeScript types in `frontend/src/api/schema.d.ts` with `openapi-typescript`. Both files are committed. Run it after any change to the API.

### Deployment

- `render.yaml` at the repo root describes one web service on the free plan. Its build command installs the Python and npm dependencies and runs `npm run build`; its start command is `npm start`; its health check is `/api/health`. `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` and `DATABASE_URL` are listed with `sync: false`, so Render asks for their values and the file holds none.
- `DATABASE_URL` is Supabase's session pooler connection string, because Render's free plan can't reach Supabase's direct connection, which needs IPv6.
- On the free plan the service sleeps after 15 minutes without requests, and the first request after that takes about a minute to answer.
- In production the frontend and API share one address, so there is no CORS. CORS for localhost stays for development.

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

The plan for this change adds the libraries for signing in (in the browser and checking tokens in the backend), the Postgres driver and the migrations, each with its case, and lists them here.

### Data model conventions

All ids are integer primary keys, except `users.id`, which is the Supabase user id (`users.md`). Times are stored as ISO 8601 text: dates as `YYYY-MM-DD` and times as UTC `YYYY-MM-DDTHH:MM:SSZ`. Every table has `created_at` and `updated_at`. Organizations, contacts, deals and activities also have `created_by` and `updated_by` (R-WHO-1).

Each table's columns are in the file for its area.

- Indexes: `contacts(organization_id)`, `deals(organization_id)`, `deals(contact_id)`, `deals(stage, position)`, `activities(contact_id)`, `activities(deal_id)`, `activities(follow_up_date)`, `events(deal_id)`, `events(contact_id)`.

### Backend layout

```
backend/
  app/
    main.py            FastAPI app, routers, CORS for localhost, migrations and
                       seeding at startup, the built frontend when it exists,
                       service errors turned into 401, 404 and 422 responses
    config.py          the only place that reads environment variables:
                       database_url (from ACCOUNTABLE_DB or DATABASE_URL),
                       test_mode (ACCOUNTABLE_TEST), supabase_url,
                       supabase_publishable_key
    db.py              engine from config.database_url, metadata, SQLite pragma,
                       Postgres pool
    auth.py            checks a token: Supabase's signing keys, or the test key in
                       test mode; returns the user id, email and name
    deps.py            FastAPI dependencies: get_conn (one connection and
                       transaction per request), get_today (the server's local date),
                       get_user (the signed-in person, R-AUTH-4)
    tables.py          SQLAlchemy Core Table definitions
    schemas.py         Pydantic request and response models
    stages.py          stage order, defaults, is_open(), is_late()
    services/          organizations.py, contacts.py, activities.py,
                       deals.py (stage change, win, revert, move), pipeline.py,
                       timeline.py, dashboard.py, search.py, users.py,
                       common.py (shared query helpers), errors.py (NotFound, Invalid)
    routers/           organizations.py, contacts.py, deals.py, activities.py,
                       pipeline.py, dashboard.py, search.py, me.py (/me and
                       /auth/config), testing_reset.py, testing_auth.py
    seed.py            deterministic sample data, `--reset`, SQLite only
    export_openapi.py  writes app.openapi() to a file, for `npm run gen:api`
  migrations/          versioned schema migrations
  tests/               pytest, one temp database per test, factories.py builders
```

Each layer has one job:

- **Routers** deal with HTTP only. They validate the request with a schema, call one service function and return its result. They never import `tables.py` or build a query.
- **Services** hold every database query and every business rule. Each function takes a connection, the person making the change where something is written, and `today` where the date matters, and returns plain data. All business rules live here, so they behave the same whether a change comes from the form or from the board. That covers changing stage, resetting probability, logging events, promoting the contact to customer and reverting it, setting the close date, keeping `furthest_stage` up to date and recording who changed what.
- **`deps.py`** is where a request gets its connection, its date and its person. Tests override `get_today` to pin the date, and `get_user` where a test isn't about signing in.
- **`testing_reset.py`** holds `POST /api/test/reset` and **`testing_auth.py`** the stand-in for Supabase Auth (`users.md`). Both are only mounted in test mode. Their names don't start with `test_`, so pytest never collects them as test files.

`tables.py` and `schemas.py` are single files while the product is only a CRM. When the first module beyond the CRM arrives (for example invoicing), they are split by area, and the services and routers follow the same split.

### API conventions

All paths start with `/api`. The API sends and receives JSON. Every request carries `Authorization: Bearer <token>`, and a missing or bad token gets a `401` with `{"detail": "Not signed in"}` (R-AUTH-4). Invalid input gets a `422` response with `{"detail": [{"field": "email", "message": "Enter a valid email address"}]}`, and a missing record gets a `404`.

Each area's endpoints are listed in its own file. These belong to no area:

| Method and path | Purpose |
|---|---|
| `GET /health` | Not signed in. Liveness check, used by Render and by the end-to-end tests to know the backend is up |
| `POST /test/reset` | Reseeds the database, including the test users. Only exists when `ACCOUNTABLE_TEST=1`, for the end-to-end tests |

### Frontend layout

```
frontend/src/
  main.tsx, App.tsx       router, QueryClientProvider, AuthGate, routes
  AppShell.tsx            floating top bar and page frame (knows the nav items),
                          with GlobalSearch and UserMenu
  api/                    client.ts (fetch wrapper, adds the token, 401s to the
                          sign-in screen, 422s to field errors),
                          hooks.ts (query client, shared query and save/delete hooks),
                          types.ts (named types from the schema),
                          openapi.json and schema.d.ts (generated, never edited)
  ui/                     generic building blocks with no CRM knowledge:
                          common.tsx (PageHeader, Money, EmptyState, Loading),
                          DataTable, SearchInput, Dialog, ConfirmDelete,
                          RecordActions, Toast, AddedBy, form/ (RecordForm and fields)
  features/
    auth/                 AuthGate, SignInPage, UserMenu, session.ts (the Supabase
                          Auth client, set up from /api/auth/config), api.ts (/me)
    search/               GlobalSearch, api.ts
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
                          initials.ts (R-USER-2),
                          theme.ts (read, save and apply light, dark or system)
  theme/                  tokens.css (brand and role tokens, both modes), global.css
  test/                   setup.ts, render.tsx, fetchMock.ts (Vitest helpers)
```

Routes: `/`, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id` and `/pipeline`. Signed out, each of them shows the sign-in screen (R-AUTH-1), so the sign-in screen has no route of its own.

The code is grouped by feature, so a new area of the product (for example invoices) is a new folder under `features/` and touches little else.

- **`ui/`** never imports from `features/`. If a component needs to know about deals or contacts, it belongs in a feature.
- **A feature** holds its pages, forms, table columns and its TanStack Query hooks (`api.ts`). It may use components from another feature, such as the deal page using `activities/Timeline`.
- **`lib/`** holds plain functions with no React, so they are easy to unit test.
- **`api/`** is the only place that calls `fetch` for the API. `features/auth/session.ts` is the only place that talks to Supabase Auth. Request and response types come from `schema.d.ts`, which `npm run gen:api` generates from the backend, so the two can't drift apart unnoticed.

- After each change, TanStack Query refetches the data it affects. For example, moving a deal refetches the pipeline, deals, dashboard, the deal itself and its contact. Signing out clears the whole cache (R-AUTH-6).
- Forms open in a dialog over the current page, so creating or editing never loses your place. The URL doesn't change for a dialog.
- The table, form and delete components in `ui/` are shared across the three record types, and each feature defines only its columns and form fields.

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_db.py` | Foreign keys are on; activities cascade with their contact; check constraints reject bad rows |
| `test_migrations.py` | Migrating an empty database gives exactly the tables, columns and indexes in `tables.py`; a database from before this change keeps its data and gives its records to the Sample data user (R-RUN-3); rendered for Postgres, the migrations turn on row-level security for every table, and on SQLite they leave it alone (R-DEPLOY-6) |
| `test_config.py` | Test mode and `npm run dev` use the SQLite file even when `DATABASE_URL` is set; `npm start` uses `DATABASE_URL`; a missing setting stops startup with its name; the seed refuses a Postgres address (R-RUN-4, R-RUN-7, R-DEPLOY-2) |
| `test_static.py` | With a built frontend, `/` and a record's address return `index.html`, a built file is served as itself, and `/api` paths are never answered with `index.html` (R-DEPLOY-1, R-DEPLOY-5) |
| `test_seed.py` | Record counts within range; every status and stage present; won and lost deals spread over the past months, some older than 90 days; late deals; overdue, due-this-week and done follow-ups; events consistent with stages; winners' contacts are customers; every record added by Sample data; reseeding twice gives the same data, every timestamp comes from the seed date, never the clock, and nothing is dated later than the start of the seed day, so no sample entry can be ahead of the clock (R-SEED-1 to R-SEED-7) |
| `test_openapi.py` | The committed `frontend/src/api/openapi.json` matches the backend's current schema, so `npm test` fails if someone changed the API without running `npm run gen:api` |
| `test_persistence.py` | Data written through one engine can be read through a new engine on the same file, which stands in for a restart (R-RUN-5); `seed --reset` wipes changes and restores the sample data (R-RUN-4); a missing file is created, migrated and seeded on startup, and a database with data isn't reseeded (R-RUN-3) |

Postgres itself is not used by the tests (R-RUN-6). The manual acceptance check runs the built app against Supabase (`testing.md`).

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `lib/format.test.ts`: full and short money (`$48,000`, `$48k`, `$1.2M`), dates and relative times.

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `smoke.spec.ts` | Signed in, the app opens on the dashboard, and every nav item opens its page with sample data and no console errors |
| `layout.spec.ts` | In a 1024px window with scrollbars shown, the dashboard, the pipeline, the three lists, a record of each kind and the sign-in screen have no sideways scrolling, and the top bar fits |
| `persistence.spec.ts` | Changes survive a page reload |
