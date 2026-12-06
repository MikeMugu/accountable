# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it is built and how it is tested. It is the authority on the product. Where the code and this file disagree, one of them is wrong and gets fixed.

Each change to the product has its own folder, `docs/changes/<branch name>/`, with an `intent.md` (what the change is for) and a `plan.md` (how to build it). Those describe the change, not the product. When a change is done, this spec is updated so it describes the product with the change in it. The stack is in `docs/TECH_STACK.md`, and the look follows the `brand` skill.

## 0. The product

### 0.1 Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### 0.2 What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer, like a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

It has five sections: the Dashboard (the landing page), Organizations, Contacts, Deals and the Pipeline board. It keeps four kinds of record: organizations, contacts, deals and activities.

### 0.3 Users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved.

### 0.4 Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.

## 1. Requirements

Each requirement has an ID so that tests and `STATUS.md` can refer to it.

### 1.1 Running the app

- **R-RUN-1** `npm run dev` starts the backend and the frontend together on Mac, Linux and Windows. It prints the URL to open, which is `http://localhost:5173`.
- **R-RUN-2** The app needs no internet connection. Fonts, icons and libraries are bundled with the app, not loaded from a CDN.
- **R-RUN-3** If the database file is missing, the backend creates it and fills it with the sample data when it starts.
- **R-RUN-4** `npm run seed` deletes all data and reloads the sample data.
- **R-RUN-5** Every change is saved in the database as soon as it is made. It survives a browser refresh and a restart of the app. The one exception is the light or dark choice, which is a display preference kept in the browser (R-THEME-3).
- **R-RUN-6** The tests use their own database file and never read or write the dev database.

### 1.2 Records and fields

| Record | Fields (required in **bold**) | Links |
|---|---|---|
| Organization | **name**, website, industry, notes | has many contacts and many deals |
| Contact | **name**, email, phone, job title, **status** (lead, qualified, customer) | belongs to at most one organization |
| Deal | **name**, **stage**, **value** (USD), probability (0 to 100), close date | at most one organization and one main contact |
| Activity | **type** (note, call, email), **description**, **occurred at**, follow-up date, done | at least one of a contact or a deal |

A lead is a contact with the lead status, so there is no separate list of leads. An activity is something that happened, or needs to happen, with a contact or deal.

- **R-REC-1** A form can't be saved if a required field is missing or a value is invalid. The form names each field that needs fixing, right next to that field.
- **R-REC-2** If an email is given, it must look like `name@domain.tld`.
- **R-REC-3** A deal's value is a whole number of US dollars, zero or more. Its probability is a whole number from 0 to 100.
- **R-REC-4** A website, if given, is stored as typed and shown as a link. If it has no scheme, `https://` is added.
- **R-REC-5** A new contact starts with the lead status. A new deal starts at the New stage, or at the column's stage when it is added from the pipeline.
- **R-REC-6** In the deal form, the contacts at the deal's organization are listed first in the main contact picker, but any contact can be chosen. If a contact is picked while the organization is empty, the organization is filled in with the contact's.

### 1.3 Stages and probability

| Stage | Order | Open? | Default probability |
|---|---|---|---|
| New | 1 | yes | 5% |
| Qualified | 2 | yes | 10% |
| Proposal | 3 | yes | 25% |
| Negotiation | 4 | yes | 60% |
| Won | 5 | no | 80% |
| Lost | 6 | no | 20% |

These defaults are deliberately cautious. Won and Lost keep 80% and 20% on purpose, and they don't affect any total, because expected revenue only counts open deals.

- **R-STG-1** When a deal's stage changes, by dragging or in the edit form, its probability is reset to the new stage's default.
- **R-STG-2** A probability set by hand is kept until the stage changes. Editing other fields doesn't reset it.
- **R-STG-3** Each change of stage adds a timeline entry to the deal, such as "Moved from Proposal to Negotiation". That entry also shows in the dashboard's recent activity.
- **R-STG-4** When a deal moves to Won, its main contact's status becomes customer if it wasn't already. An entry such as "Became a customer (deal: Acme renewal)" is added to the contact's timeline.
- **R-STG-5** When a deal moves to Won or Lost and has no close date, or one in the future, the close date is set to today. It can still be edited afterwards.
- **R-STG-6** A deal is **late** when it is open and its close date is before today. A late deal is marked in the deals table and on its pipeline card.
- **R-STG-7** When a deal moves out of Won, to an open stage or to Lost, its main contact goes back to the status they had before the win. This happens only if the win made them a customer, they are still a customer, and they have no other won deal. An entry such as "No longer a customer (deal reopened: Acme renewal)" is added to the contact's timeline. The close date and the furthest stage are left as they are.

### 1.4 Tables (Organizations, Contacts, Deals)

- **R-TBL-1** Every table has a search box. The search matches any of the text columns shown, ignores case, and filters as you type.
- **R-TBL-2** Clicking a column heading sorts by that column. Clicking it again reverses the order. An arrow shows the current sort.
- **R-TBL-3** Every table has an "Add" button that opens the form for a new record. Each row has edit and delete actions.
- **R-TBL-4** Clicking a row opens the record's page.
- **R-TBL-5** The Contacts table has a status filter: All, Lead, Qualified or Customer. The filter works together with the search.
- **R-TBL-6** The columns are:
  - Organizations: name, industry, website, contacts (count), open deals (count), open value.
  - Contacts: name, organization, job title, email, phone, status.
  - Deals: name, organization, main contact, stage, value, probability, close date, with a late marker on late deals.

### 1.5 Deleting

- **R-DEL-1** Deleting a record always asks first. The dialog names the record and says what will happen to the records linked to it, with counts, for example "2 contacts and 3 deals will be kept, with no organization."
- **R-DEL-2** Deleting an organization keeps its contacts and deals and clears their organization.
- **R-DEL-3** Deleting a contact keeps its deals and clears their main contact. It deletes the activities linked to the contact, including activities that are also linked to a deal.
- **R-DEL-4** Deleting a deal deletes the activities linked to it, including activities that are also linked to a contact, and deletes its stage-change entries.
- **R-DEL-5** Deleting an activity asks first and removes it from every timeline it appears in.

### 1.6 Record pages

- **R-PAGE-1** The organization page shows its details, its contacts and its deals. Each contact and deal links to its own page.
- **R-PAGE-2** The contact page shows the contact's details, a link to its organization, its deals, and its timeline.
- **R-PAGE-3** The deal page shows the deal's details, links to its organization and main contact, and its timeline.
- **R-PAGE-4** Each page has edit and delete actions. After a delete, the app goes back to the record's table.

### 1.7 Activities and timelines

- **R-ACT-1** An activity can be logged from a contact's page or a deal's page. The form fills in that contact or deal and lets you also pick the other kind of record. On a deal's page the deal's main contact is suggested.
- **R-ACT-2** A timeline lists the activities linked to the record and its system entries (stage changes, became a customer, no longer a customer), newest first.
- **R-ACT-3** An activity linked to both a contact and a deal shows in both timelines.
- **R-ACT-4** Activities can be edited and deleted from any timeline they appear in. System entries can't be edited or deleted.
- **R-ACT-5** An activity with a follow-up date that isn't done is a **follow-up**. It can be marked done from the timeline or from the dashboard. A follow-up is **overdue** when its date is before today, and **upcoming** otherwise.

### 1.8 Pipeline

- **R-PIPE-1** The board has six columns, one per stage, in stage order, Won and Lost included. The Won and Lost columns show only the deals that closed in the last 90 days, by close date, and their headers say "Last 90 days". Older closed deals stay in the Deals table.
- **R-PIPE-2** A card shows the deal's name, organization, value, probability and close date. Late deals are marked.
- **R-PIPE-3** Dragging a card to another column changes the deal's stage, which triggers R-STG-1 to R-STG-5 and R-STG-7.
- **R-PIPE-4** A card can be dropped at any place in any column, including higher or lower in its own column. It stays there after a refresh.
- **R-PIPE-5** Each column header shows the number of deals, their total value and their expected revenue, counting only the deals shown in that column. The board header shows the total value and expected revenue of the open deals only.
- **R-PIPE-6** All figures update as soon as a card is dropped, before the server answers. If the server rejects the move, the card goes back and a message says so.
- **R-PIPE-7** Each column has an "Add deal" button that opens the deal form with the stage already set to that column.
- **R-PIPE-8** Clicking a card, as opposed to dragging it, opens the deal's page.
- **R-PIPE-9** Cards can also be moved with the keyboard, using the drag library's keyboard sensor. Space picks up and drops a card, Left and Right move it to the next column, Up and Down move it within its column, and Enter opens the deal.

### 1.9 Dashboard

The dashboard is the landing page at `/`. It covers the last 12 months, including the current month.

- **R-DASH-1** Headline figures:
  - open pipeline value;
  - expected revenue (the sum over open deals of value times probability);
  - revenue won this month;
  - deals won this month;
  - the number of overdue follow-ups.
- **R-DASH-2** A **line chart** of the revenue won each month over the 12 months.
- **R-DASH-3** A **bar chart** of the number of deals won and deals lost each month over the 12 months.
- **R-DASH-4** A **sales funnel** of the total value of the deals that reached each open stage. A deal reached a stage if its furthest stage is that stage or a later one. Won deals count as having reached Negotiation.
- **R-DASH-5** A **pipeline visual**: a donut of the open stages, sized by value. Clicking it goes to the pipeline.
- **R-DASH-6** **Follow-ups**: the overdue follow-ups first, oldest first, then those due today or in the next 7 days. Each one has a checkbox to mark it done and a link to its contact or deal. Overdue ones say how late they are ("6d late"); upcoming ones say "Today", "Tomorrow" or a date ("Dec 4").
- **R-DASH-7** **Recent activity**: the 10 most recent activities and system entries, newest first, each linked to its record.
- **R-DASH-8** A deal is counted in a month by its close date. Revenue won is the sum of the values of the deals won.
- **R-DASH-9** The figures are computed from the data each time the dashboard is shown, so a deal just won or a follow-up just added appears straight away. Every screen refetches its data when it's shown.

### 1.10 Sample data

- **R-SEED-1** About 15 organizations in at least 6 industries, 40 contacts, 30 deals and 80 activities.
- **R-SEED-2** Contacts at every status. Deals at every stage, including deals won and lost spread over the past 12 months, open deals expected to close in the coming months, and 3 to 4 late deals.
- **R-SEED-3** The stage-change entries match each deal's history. Contacts with a won deal are customers. Some won and lost deals closed more than 90 days ago, so the pipeline's 90-day window and the full Deals table both have something to show.
- **R-SEED-4** Some follow-ups are overdue, some are due this week, and some are done.
- **R-SEED-5** Dates are set relative to the day the seed runs, so the data always looks current. The seed is deterministic, with a fixed random seed, so the tests can rely on it.
- **R-SEED-6** A handful of contacts and deals have no organization, so empty links show up in the app.

### 1.11 Light and dark mode

- **R-THEME-1** The app has a light mode and a dark mode. Light mode is the default.
- **R-THEME-2** A toggle in the top bar switches between them on every page, straight away, with no reload. It is an icon button labelled "Switch to dark mode" in light mode (moon icon) and "Switch to light mode" in dark mode (sun icon), and works with the keyboard.
- **R-THEME-3** The choice is kept in the browser's `localStorage`, under the key `accountable-theme`, with the value `light` or `dark`. It survives a reload and a restart of the app. A missing or unknown value, or a browser that blocks storage, gives light mode.
- **R-THEME-4** The saved mode is applied before the page first paints, so a dark-mode user never sees a flash of light mode.
- **R-THEME-5** Every section, dialog, menu, toast, form field, chart and empty state follows the mode. Light mode looks exactly as it did before dark mode existed, apart from the toggle.
- **R-THEME-6** In dark mode, all text meets a contrast of at least 4.5:1 against the surface it sits on, as in section 2.6.

### 1.12 Not in the product

Accountable does not have: sign-in, user accounts or several users; a record of who did what; access from beyond the computer it runs on; following the device's own light or dark setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data. The layout targets screens 1280px wide and wider, and must still work at 1024px.

## 2. Design

### 2.1 Architecture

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

#### Libraries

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

### 2.2 Data model

All ids are integer primary keys. Times are stored as ISO 8601 text: dates as `YYYY-MM-DD` and times as UTC `YYYY-MM-DDTHH:MM:SSZ`. Every table has `created_at` and `updated_at`.

```
organizations
  id, name NOT NULL, website, industry, notes

contacts
  id, name NOT NULL, email, phone, job_title,
  status NOT NULL CHECK IN ('lead','qualified','customer'),
  organization_id NULL -> organizations.id ON DELETE SET NULL

deals
  id, name NOT NULL,
  stage NOT NULL CHECK IN ('new','qualified','proposal','negotiation','won','lost'),
  value INTEGER NOT NULL CHECK >= 0,
  probability INTEGER NOT NULL CHECK 0..100,
  close_date NULL,
  position INTEGER NOT NULL,               -- order within its stage column
  furthest_stage NOT NULL,                 -- furthest open stage reached, for the funnel
  organization_id NULL -> organizations.id ON DELETE SET NULL,
  contact_id NULL -> contacts.id ON DELETE SET NULL

activities
  id, type NOT NULL CHECK IN ('note','call','email'),
  description NOT NULL, occurred_at NOT NULL,
  follow_up_date NULL, done INTEGER NOT NULL DEFAULT 0,
  contact_id NULL -> contacts.id ON DELETE CASCADE,
  deal_id NULL -> deals.id ON DELETE CASCADE,
  CHECK (contact_id IS NOT NULL OR deal_id IS NOT NULL)

events                                      -- system timeline entries
  id, kind NOT NULL CHECK IN ('stage_changed','became_customer','customer_reverted'),
  occurred_at NOT NULL,
  from_stage NULL, to_stage NULL,
  previous_status NULL,                    -- on became_customer: status before the win
  deal_id NULL -> deals.id ON DELETE CASCADE,
  contact_id NULL -> contacts.id ON DELETE CASCADE
```

- The foreign keys carry out the delete rules in R-DEL-2 to R-DEL-4. The `ON DELETE CASCADE` on both activity links deletes an activity when either of its records is deleted.
- A `stage_changed` event sets `deal_id`. A `became_customer` event sets `contact_id`, `deal_id` (so its text can name the deal) and `previous_status`. Deleting that deal deletes the entry too, which is acceptable.
- R-STG-7 uses the latest `became_customer` event for that deal and contact to find the status to go back to, and records a `customer_reverted` event. If there is no such event, the win didn't change the contact's status, so nothing is reverted.
- Positions are whole numbers that start at 0 in each column. A move renumbers the source and target columns in the same transaction.
- Indexes: `contacts(organization_id)`, `deals(organization_id)`, `deals(contact_id)`, `deals(stage, position)`, `activities(contact_id)`, `activities(deal_id)`, `activities(follow_up_date)`, `events(deal_id)`, `events(contact_id)`.

### 2.3 Backend layout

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

### 2.4 API

All paths start with `/api`. The API sends and receives JSON. Invalid input gets a `422` response with `{"detail": [{"field": "email", "message": "Enter a valid email address"}]}`, and a missing record gets a `404`.

| Method and path | Purpose |
|---|---|
| `GET /health` | Liveness check, used by the end-to-end tests to know the backend is up |
| `GET /organizations` | List, with `contact_count`, `open_deal_count`, `open_value` |
| `POST /organizations` | Create |
| `GET /organizations/{id}` | Detail, with its `contacts` and `deals` |
| `PATCH /organizations/{id}` | Update |
| `DELETE /organizations/{id}` | Delete |
| `GET /organizations/{id}/delete-preview` | `{contacts: n, deals: n}` kept with no organization |
| `GET /contacts?status=` | List, with `organization_name` |
| `POST`, `GET`, `PATCH`, `DELETE /contacts[/{id}]` | Create, detail with `organization` and `deals`, update, delete |
| `GET /contacts/{id}/delete-preview` | `{deals: n, activities: n}` |
| `GET /contacts/{id}/timeline` | Activities and events, newest first |
| `GET /deals` | List, with organization name, contact name and `is_late` |
| `POST`, `GET`, `PATCH`, `DELETE /deals[/{id}]` | A PATCH that changes `stage` runs the stage-change rules |
| `GET /deals/{id}/delete-preview` | `{activities: n}` |
| `GET /deals/{id}/timeline` | Activities and events, newest first |
| `POST /deals/{id}/move` | Body `{stage, position}`, returns the updated pipeline |
| `GET /pipeline` | Columns in stage order, each with its deals, `count`, `total_value` and `expected_revenue`, plus board totals for open deals. The Won and Lost columns only include deals closed in the last 90 days |
| `POST /activities`, `GET`, `PATCH`, `DELETE /activities/{id}` | Create, read, update, delete. `done` is set through PATCH |
| `GET /dashboard` | Every dashboard figure and series in one response (below) |
| `POST /test/reset` | Reseeds the database. Only exists when `ACCOUNTABLE_TEST=1`, for the end-to-end tests |

`GET /dashboard` returns:

```json
{
  "kpis": {"open_value": 0, "expected_revenue": 0, "won_value_this_month": 0,
           "won_count_this_month": 0, "overdue_follow_ups": 0},
  "months": [{"month": "2025-12", "won_value": 0, "won_count": 0, "lost_count": 0}],
  "funnel": [{"stage": "new", "value": 0, "count": 0}],
  "pipeline": [{"stage": "new", "value": 0, "expected": 0, "count": 0}],
  "follow_ups": {"overdue": [], "upcoming": []},
  "recent": []
}
```

`months` always has 12 entries, oldest first, and months with nothing in them are zero. "Today" is the server's local date, from the `get_today` dependency. The service functions take a `today` argument so the tests can fix the date.

### 2.5 Frontend layout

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
- **The mode** is the `data-theme` attribute on `<html>`: absent for light, `dark` for dark. A short inline script in `frontend/index.html` reads `localStorage` and sets it before the app loads (R-THEME-4). After that, `lib/theme.ts` is the only code that reads or writes the attribute and the stored value, and `ThemeToggle` uses it. No React context is needed, because everything that changes with the mode does so through CSS tokens.
- **`api/`** is the only place that calls `fetch`. Request and response types come from `schema.d.ts`, which `npm run gen:api` generates from the backend, so the two can't drift apart unnoticed.

- After each change, TanStack Query refetches the data it affects. For example, moving a deal refetches the pipeline, deals, dashboard, the deal itself and its contact.
- The pipeline move is optimistic: the cache is updated when the card is dropped and rolled back if the server returns an error.
- Forms open in a dialog over the current page, so creating or editing never loses your place. The URL doesn't change for a dialog.
- The table, form and delete components in `ui/` are shared across the three record types, and each feature defines only its columns and form fields.

### 2.6 Visual design

The look follows the `brand` skill, which takes priority over any general design guidance. It is designed for a laptop or desktop screen, in a light mode (the default) and a dark mode. Every color is a token defined once in `theme/tokens.css`, for both modes. Nothing else in the code uses a raw color value or a mode-specific override.

#### Tokens

There are two kinds of token:

- **Brand colors** (`--sea-green`, `--marigold`, `--coral`, `--cerulean`, `--raspberry`, `--midnight`, `--sea-mist`, `--white`) are the same in both modes. They are used for fills, such as stage colors, the primary button, the featured tile and chart series, and for text on those fills.
- **Role tokens** (`--page`, `--panel`, `--ink`, `--ink-muted`, `--ink-faint`, `--link`, `--focus`, `--hairline`, `--divider`, the `-ink` text colors, the tints, the tooltip, backdrop and shadows) describe what a color is for. Dark mode redefines only these. Text and lines on a page or panel always use a role token, never `--midnight` or `--cerulean` directly, so they switch with the mode.

Light mode, in `:root`:

```css
:root {
  --font-sans: "Instrument Sans", system-ui, sans-serif;     /* headings and body */
  --font-serif: "Instrument Serif", Georgia, serif;          /* accents only */
  --font-mono: "JetBrains Mono", ui-monospace, monospace;    /* numbers, money, dates */

  --sea-green: #06D6A0;  --marigold: #FFC145;  --coral: #F78C6B;
  --cerulean: #118AB2;   --raspberry: #EF476F;
  --midnight: #073B4C;   --sea-mist: #CDD8DB;

  /* darker text-safe versions for small text on white (contrast 4.5:1 or more) */
  --sea-green-ink: #047A5C;  --marigold-ink: #8A5A00;  --coral-ink: #A8441F;
  --cerulean-ink: var(--cerulean);  --raspberry-ink: #C2254D;

  --page: #F0F4F5;  --panel: #FFFFFF;
  --ink: var(--midnight);  --ink-muted: #4A6B76;  --ink-faint: #7C959D;
  --link: var(--cerulean);  --focus: var(--cerulean);  --hairline: #E1E8EA;
  --divider: var(--sea-mist);
  --tooltip: var(--midnight);  --tooltip-ink: var(--white);  --tooltip-muted: var(--sea-mist);
  --backdrop: rgba(7, 59, 76, .4);

  --radius-panel: 14px;  --radius-control: 8px;  --radius-pill: 999px;
  --shadow-panel: 0 1px 2px rgba(7, 59, 76, .06), 0 4px 16px rgba(7, 59, 76, .05);
  color-scheme: light;
}
```

Light mode keeps the exact values it had before dark mode, so it looks the same. `tokens.css` also holds the tints, quiet greys, control border and lift and dialog shadows; each of those is a role token too.

Dark mode, in `:root[data-theme="dark"]`, following the brand's dark surfaces (a `#04232E` page, black panels and cards, Sea Mist ink) and lightening the text colors for dark backgrounds:

```css
:root[data-theme="dark"] {
  --page: #04232E;  --panel: #000000;
  --ink: var(--sea-mist);  --ink-muted: #8FA6AD;  --ink-faint: #7D969E;
  --link: #4FB3D9;  --focus: #4FB3D9;  --hairline: #17343E;
  --divider: #2A4A55;

  /* on dark surfaces the brand colors themselves are text-safe */
  --sea-green-ink: var(--sea-green);  --marigold-ink: var(--marigold);
  --coral-ink: var(--coral);  --cerulean-ink: #4FB3D9;  --raspberry-ink: #F57A97;

  --tooltip: var(--sea-mist);  --tooltip-ink: var(--midnight);  --tooltip-muted: #3D5D68;
  --backdrop: rgba(0, 0, 0, .6);
  --shadow-panel: 0 1px 2px rgba(0, 0, 0, .4), 0 4px 16px rgba(0, 0, 0, .35);
  /* a hairline ring, so a black dialog or lifted card stays distinct over a black panel */
  --shadow-lift: 0 0 0 1px #24434E, 0 10px 30px rgba(0, 0, 0, .55), 0 2px 6px rgba(0, 0, 0, .4);
  --shadow-dialog: 0 0 0 1px #24434E, 0 24px 60px rgba(0, 0, 0, .6);
  color-scheme: dark;
}
```

The tints, quiet greys and control border get dark values in the same block: tints become a little stronger so pills stay readable on black, the "ink tint" behind the active nav item becomes a Sea Mist tint, and the quiet greys become dark teal. `--midnight-tint` is a brand tint for use on a brand fill (the icon chip on the Sea Green tile), so it does not change. Toasts use the tooltip colors, so they show as a light chip in dark mode; an error toast stays Raspberry with white text. `color-scheme` makes the browser's own parts, such as scrollbars, date pickers and select menus, follow the mode.

#### Contrast

- In both modes, small text on `--page` or `--panel` uses `--ink`, `--ink-muted`, `--ink-faint`, `--link` or an `-ink` color.
- In dark mode, every one of those meets 4.5:1 or more against both `--page` and `--panel` (R-THEME-6). For example, `--ink-muted` is 6.4:1 on the page and 8.2:1 on a panel, and `--link` is 6.8:1 and 8.8:1.
- Text on a solid brand fill (Midnight on Sea Green, Marigold or Coral; white on Cerulean and Raspberry) is the same in both modes, because the fill doesn't change.

#### Color roles

- **Primary actions**, such as Save, Add or Log activity: a Sea Green fill with Midnight text.
- **Links and information**: Cerulean, through `--link` (a lighter Cerulean in dark mode). Focus rings use `--focus`.
- **Highlight or alert**: Raspberry with white text, for late deals, overdue follow-ups, delete buttons, error messages and the Won stage. An alert always comes with words ("Late", "Overdue"), so it doesn't depend on color alone.
- **Stage colors**, in the brand's order for things side by side: New is Sea Green, Qualified is Marigold, Proposal is Coral, Negotiation is Cerulean and Won is Raspberry, the fifth color, used here as a highlight. Lost is Sea Mist, a neutral that reads as closed. The colors are used for the column header dots, the stage pills, and the funnel and pipeline segments, which show the four open stages in the order Sea Green, Marigold, Coral, Cerulean. A won deal is never late, so the Won color and the "Late" pill never appear on the same card.
- **Contact status**, three side by side in the brand's order: a lead is Sea Green, qualified is Marigold and a customer is Coral.
- **Pills**: a 15% tint of the color as the background and the `-ink` version, or Midnight, as the text.
- **Chart series**, in order: Sea Green, Marigold, Coral, Cerulean, Raspberry, as the brand sets out. Revenue won is Sea Green. On the won and lost bar chart, won is Sea Green and lost is Marigold.
- **Dark mode** keeps every solid fill as it is: the primary button, the Sea Green expected revenue tile, the solid stage column headers, the funnel segments, the donut and the chart series. Only surfaces, text, lines, tints and shadows change.
- **Charts** take every color as a `var(--token)` value, never a hex string in code, so they switch with the mode like everything else.

#### Surfaces and layout

- The page background is `--page`. Content sits on panels (`--panel`: white in light mode, black in dark mode) with rounded corners, a soft shadow and no outline. Wherever this spec says "white panel", dark mode uses the black panel.
- Panels never have a border on one side only, and there is no rule across the top of the page.
- Gradients are rare: at most a faint one in the dashboard's line chart area fill.
- **The target design is in `docs/mockups/final-dashboard.html` and `final-pipeline.html`, with a screenshot (`.png`) beside each.** The dashboard and pipeline match them in layout, components, colors, type and spacing. Other screens (tables, record pages and dialogs) use the same top bar, page title, panels and type. Where this text and the mockups differ, the mockups win on looks and this spec wins on behavior. The design is mockup C (Workspace), with the sales funnel and pipeline board from mockup B, and the funnel drawn as a funnel shape. Mockups A, B and C are kept only for reference. The mockups are light mode. Dark mode has the same layout, components, type and spacing, with the dark tokens.
- Navigation is a floating top bar: a white panel, 16px from the top and sides of the window, with rounded corners. It has the Accountable logo (a Midnight square with a Sea Green chevron, plus the wordmark in Instrument Sans bold, in `--ink`), a thin divider, the five nav items with outline icons (Dashboard, Pipeline, Deals, Contacts, Organizations), a search field, the light/dark toggle (R-THEME-2) and the "Add deal" button. The toggle is a quiet icon button the same height as the search field, with a tooltip that repeats its label. The active nav item has a light ink tint, `--ink` text in semibold and a Sea Green-ink icon. The search field has a soft grey fill, shows a Ctrl K hint (Cmd K on a Mac), and Ctrl+K or Cmd+K focuses it from any page.
- The content is at most 1440px wide, with 24px side padding.
- Each page opens with a title in Instrument Sans, semibold, at 28px. The dashboard's title is the greeting. The page subtitle sits under the title in `--ink-muted`, and the page's actions sit on the right.
- Spacing uses a 4px scale. Body text is 14px and table text is 14px with 44px rows.

#### Type

- Instrument Sans is used everywhere by default, headings included.
- Instrument Serif is used only as an accent, for example the date on the dashboard's follow-ups panel, empty states and dialog titles.
- JetBrains Mono, with tabular figures, is used for every amount, percentage, count and date in tables, cards and charts, so the digits line up.

#### Money

- Amounts always show their currency: `$48,000` in tables, forms and the dashboard's headline tiles, with a "USD" label on value fields and headline figures.
- On pipeline cards and chart axes, amounts are shortened to `$48k` or `$1.2M`, and the full amount shows in a tooltip.

#### Tone

- Labels are short and in plain business English, with no jargon and no exclamation marks. Examples: "Add deal", "Log activity", "Mark done", "Delete contact?".
- Empty states say what to do next, for example "No deals yet. Add one to start your pipeline."

### 2.7 Screens

**Dashboard** (`docs/mockups/final-dashboard.png`). The title is a greeting for the time of day ("Good morning"), with the subtitle "Sales over the last 12 months, in US dollars." Under it, the page has two columns.

- **Today**, a 360px column on the left that stays in view as the page scrolls:
  - today's date in Instrument Serif, with "Your follow-ups" under it;
  - an Overdue group with a Raspberry count badge, where each item has a light Raspberry tint and says how late it is ("6d late");
  - a Next 7 days group with a grey count badge;
  - a checkbox to mark each follow-up done, and a link to its contact or deal;
  - a "Log activity" button at the foot.
- **The main column**, from top to bottom:
  - **Four headline tiles.**
    - Expected revenue is the featured tile, filled Sea Green with Midnight text.
    - The other three are open pipeline (with the number of late deals), won this month (with the change on last month), and deals won this month (with the number of overdue follow-ups).
    - Each tile has a small icon chip at its top right.
  - **Revenue won and Deals won and lost**, side by side at 1.4 to 1.
    - The line chart has the 12-month total in its header, a Sea Green-ink line with a faint area fill, and a tooltip on the latest month.
    - The bar chart groups won (Sea Green) and lost (Marigold) for each month.
  - **Sales funnel and Open pipeline**, side by side at 1 to 1.
    - The funnel is a true funnel shape: one trapezoid per open stage, stacked and centered, in the stage colors.
      - Each segment's top edge is as wide as its stage's value, and its bottom edge as wide as the next stage's, so the outline narrows smoothly. The last segment tapers to about 70% of its own width.
      - The value is shown inside each segment in mono, white on Cerulean and Midnight on the others.
      - To the right, each row shows the stage name, its number of deals and, from Qualified down, the share of value carried from the stage before in Sea Green ink, for example "83% of Qualified".
      - It's drawn as a small SVG component, because Recharts' own `FunnelChart` can't show the side labels.
    - The open pipeline is a donut of the open stages by value, with the total open value in its center. Its legend lists each stage's count, value and expected revenue. A "Pipeline" link goes to `/pipeline`.
  - **Recent activity**: a list of the latest entries, each with a type icon, a description, the linked record in Cerulean and the relative time.

The overdue count from R-DASH-1 appears as the badge on the Overdue group and in the deals-won tile. The charts use `--quiet` gridlines, mono axis labels in `--ink-faint` and tooltips in `--tooltip` with `--tooltip-ink` text (Midnight with white text in light mode, Sea Mist with Midnight text in dark mode). Text drawn on a panel, such as the donut's center total and the funnel's side labels, uses `--ink`. The line chart's line and dots use `--sea-green-ink`, so they are bright Sea Green in dark mode.

**Tables.** The page header has the title, a record count, a search field and the Add button. On Contacts, a segmented control for the status filter sits beside the search. The table is a white panel with a sticky header row, sortable headings that show an arrow, and a row highlight on hover. The edit and delete icon buttons show on hover and keyboard focus. Late deals show a Raspberry "Late" pill next to the close date, which is also shown in Raspberry text.

**Record pages.** The title is the record name, and the header also has its pill (status or stage) and the Edit and Delete buttons. The page has two columns:

- The left column, 4 of 12, holds a details panel and a linked records panel.
- The right column, 8 of 12, holds the timeline with "Log activity" at the top.

Each timeline entry has an icon (note, call, email or system), the description, the date and the linked records, plus a follow-up chip that shows the date, overdue in Raspberry, and a "Mark done" action. System entries are shown in a quieter muted style.

**Pipeline** (`docs/mockups/final-pipeline.png`). Under the title is a summary panel. It shows the open pipeline and expected revenue as large mono figures, next to a stacked bar of the open stages, with each stage's name and value under its segment.

The board has six columns.

- **Open columns:** the four open stages take equal widths.
- **Won and Lost:** these two columns are a little narrower, and sit under a "Closed · last 90 days" label.
- **Narrow screens:** the board scrolls sideways only when the screen is narrower than about 1280px.

Each column header is a solid block of its stage color. It shows the stage name and the number of deals, and below them the total value and the expected revenue in mono.

- New, Qualified and Proposal headers use Midnight text, and Negotiation uses white.
- Won uses a Raspberry tint with Raspberry-ink text, and Lost a quiet grey with muted text, so the closed columns are quieter. In dark mode these come from the dark tint, quiet and `-ink` tokens.

An open card is a white panel showing:

- the deal name and its value, on the first line;
- the organization, in muted text;
- the main contact's initials, the close date and the probability;
- a "Late" pill and Raspberry date when the deal is late;
- a thin probability bar along the bottom.

Cards in Won and Lost are more compact: name, value, organization and close date.

The card being dragged lifts, tilting slightly and casting a stronger shadow. The cards in the target column move apart to show where it will land. "Add deal" is a soft button at the foot of each column.

**Dialogs.** Forms and delete confirmations are centered panels over `--backdrop` (Midnight at 40% in light mode, black at 60% in dark mode), with focus kept inside the dialog. Each field's error shows under the field in Raspberry-ink, and the first invalid field gets the focus. In a delete dialog, the delete button is filled Raspberry and the Cancel button is the default.

## 3. Testing

### 3.1 Principles

- **Tests never touch the dev data.** Every test run uses its own SQLite file, set through `ACCOUNTABLE_DB`. pytest makes a fresh file for each test, and Playwright makes one for each run. If `ACCOUNTABLE_DB` points at the dev file, the backend refuses to start in test mode.
- **Fixed inputs.**
  - Business rules that depend on the date take a `today` argument, so pytest can pin the date.
  - The seed is deterministic.
  - End-to-end assertions are worked out from the data the test can see, not from hard-coded numbers that change with the calendar.
- **Every requirement has at least one test.** Test names or comments mention the requirement IDs they cover (for example `test_r_stg_7_reverts_customer_status`), so `grep R-STG-7` finds them.
- **Test what the user sees.** Playwright finds elements by role, label and text. A `data-testid` is added only where nothing else is stable, such as pipeline columns and cards.
- **No sleeps.** Tests wait for something visible or a network response, never for a fixed time.
- **At least 80% unit test coverage.** Vitest needs 80% of lines, statements, functions and branches, and pytest 80% of statements. Coverage leaves out tests, test helpers, generated types and `main.tsx`, which only mounts the app.
- **Checks are never weakened.** No disable comments, ignores or lowered thresholds. A rule that doesn't suit the code is raised with a person first.
- **Passing tests aren't the finish line.** A person also tries the app by hand (section 3.6).

### 3.2 Running the tests and checks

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

### 3.3 Backend tests (pytest, `backend/tests/`)

A `conftest.py` fixture creates a temporary database and the tables, overrides `get_today` with a fixed date, and yields a FastAPI `TestClient` and a connection. Data is built with small factory helpers (`factories.py`), not the full seed, except in `test_seed.py`.

| File | Covers |
|---|---|
| `test_db.py` | Foreign keys are on; activities cascade with their contact; check constraints reject bad rows |
| `test_validation.py` | Required fields for each record (R-REC-1); email format (R-REC-2); value and probability limits (R-REC-3); the website scheme (R-REC-4); defaults (R-REC-5); an activity needing a contact or a deal; the shape of 422 responses |
| `test_crud.py` | Create, read, update and delete for each resource; 404 for missing records; list fields such as `contact_count`, `open_value` and `is_late` |
| `test_stages.py` | Probability reset on a stage change (R-STG-1); a hand-set probability kept across other edits (R-STG-2); the stage-change event and its text (R-STG-3); won makes the contact a customer, with an event, and doesn't when they already are one (R-STG-4); the close date set on Won or Lost (R-STG-5); `is_late` at the boundary days (R-STG-6); reverting when a deal leaves Won, kept when the contact has another win or was edited since (R-STG-7); `furthest_stage` |
| `test_delete.py` | Every delete rule (R-DEL-2 to R-DEL-5), including an activity linked to both records deleted from either side; the counts in each `delete-preview` |
| `test_pipeline.py` | Moves within a column and between columns, with positions renumbered and no gaps or duplicates; a move to a position past the end; column and board totals; open-only board totals; the 90-day window for Won and Lost (R-PIPE-1, R-PIPE-5) |
| `test_timeline.py` | Activities and events merged newest first; an activity linked to both records showing in both timelines (R-ACT-2, R-ACT-3) |
| `test_dashboard.py` | Every figure against a small hand-built dataset with a fixed `today`: headline figures, 12 months with zero months filled in, the funnel by `furthest_stage`, the pipeline segments, overdue and next-7-day follow-ups with done ones left out, recent activity limited to 10 (R-DASH-1 to R-DASH-9) |
| `test_seed.py` | Record counts within range; every status and stage present; won and lost deals spread over the past months, some older than 90 days; late deals; overdue, due-this-week and done follow-ups; events consistent with stages; winners' contacts are customers; reseeding twice gives the same data, every timestamp comes from the seed date, never the clock, and nothing is dated later than the start of the seed day, so no sample entry can be ahead of the clock (R-SEED-1 to R-SEED-6) |
| `test_openapi.py` | The committed `frontend/src/api/openapi.json` matches the backend's current schema, so `npm test` fails if someone changed the API without running `npm run gen:api` |
| `test_persistence.py` | Data written through one engine can be read through a new engine on the same file, which stands in for a restart (R-RUN-5); `seed --reset` wipes changes and restores the sample data (R-RUN-4); a missing file is created and seeded on startup (R-RUN-3) |

### 3.4 Frontend tests (Vitest, `frontend/src/**/*.test.ts(x)`)

Vitest runs in `jsdom` with React Testing Library, and mocks the API at the fetch layer.

- `lib/format.test.ts`: full and short money (`$48,000`, `$48k`, `$1.2M`), dates and relative times.
- `lib/stages.test.ts`: stage order, default probabilities, open and closed, late, and overdue versus upcoming, all at day boundaries.
- `lib/validation.test.ts`: each Zod schema accepts valid input and gives the expected message for each invalid field.
- `features/pipeline/PipelinePage.test.tsx`: the optimistic move updates the column and board totals at once, and rolls back with a message when the API returns an error (R-PIPE-6).
- `features/dashboard/charts/SalesFunnel.test.tsx`: the funnel's segment widths, taper, share labels and an empty funnel (R-DASH-4).
- `ui/DataTable.test.tsx`: search across columns ignores case; sorting by heading and reversing, with text sorted ignoring case; the contacts status filter combined with search (R-TBL-1, R-TBL-2, R-TBL-5).
- `ui/ConfirmDelete.test.tsx`: the dialog names the record and the linked records for each type, and Cancel is the default (R-DEL-1).
- `ui/form/RecordForm.test.tsx`: errors show next to the fields, and the first invalid field gets focus.
- `features/deals/DealForm.test.tsx`: contacts at the chosen organization are listed first; picking a contact fills in an empty organization (R-REC-6).
- `lib/theme.test.ts`: light is the default; a stored `dark` is read back; a missing, unknown or unreadable value gives light; saving writes the key and sets or removes `data-theme` (R-THEME-1, R-THEME-3).
- `ui/ThemeToggle.test.tsx`: the button's label and icon match the mode, and clicking it switches the mode and saves it (R-THEME-2).
- `theme/tokens.test.ts`: reads `tokens.css` and checks that, in dark mode, each text token is at least 4.5:1 against `--page` and `--panel`, and the chart tooltip text is 4.5:1 on the tooltip in both modes (R-THEME-6).

Besides these, every page, form, record page, timeline, chart, shared UI component, the app shell and the API client has a test file beside it. Each one checks what the user sees and what is sent to the API, through roles, labels and visible text.

### 3.5 End-to-end tests (Playwright, `e2e/`)

**Setup** (`playwright.config.ts` and `e2e/fixtures.ts`):

- `webServer` starts the backend on port 8001, with `ACCOUNTABLE_DB` set to a temp file and `ACCOUNTABLE_TEST=1`. It also starts the frontend on port 5174 (with `--bypass-lock`), proxying to 8001. Neither touches the dev ports, so the tests can run while `npm run dev` is up.
- The tests use the installed Google Chrome (`channel: "chrome"`) at a 1440 by 900 viewport.
- `workers: 1`, because the tests share one database. Before every test, a `POST /api/test/reset` call reseeds the database, so tests don't depend on each other. That endpoint only exists when `ACCOUNTABLE_TEST=1`.
- A shared fixture records `console.error` messages, `pageerror` events and any request to a host other than this machine, and fails the test if there are any.
- Traces and screenshots are kept on failure. Video is off, because it would need an extra ffmpeg download.
- Dragging uses `page.mouse` down, several move steps and up, because dnd-kit ignores the synthetic events `dragTo` sends. One test also moves a card with the keyboard (R-PIPE-9).

| File | Covers |
|---|---|
| `smoke.spec.ts` | The app opens on the dashboard, and every nav item opens its page with sample data and no console errors |
| `layout.spec.ts` | In a 1024px window with scrollbars shown, the dashboard, the pipeline, the three lists and a record of each kind have no sideways scrolling |
| `organizations.spec.ts` | Add, search, sort, edit and delete; the organization page lists its contacts and deals; deleting keeps them with no organization |
| `contacts.spec.ts` | The same table actions; the status filter; the contact page shows its organization, deals and timeline; deleting keeps its deals and removes its activities |
| `deals.spec.ts` | The same table actions; a late deal is marked; changing the stage in the form resets the probability; deleting removes its activities from the contact's timeline |
| `validation.spec.ts` | Each form refuses to save without its required fields and names them; a bad email; an activity with no contact or deal |
| `activities.spec.ts` | Log an activity from a deal and link it to a contact, and it shows in both timelines; edit and delete it; add a follow-up, see it on the dashboard, mark it done, and it disappears |
| `pipeline.spec.ts` | Drag between columns, which changes the stage, probability and totals at once, and the deals table agrees; drag within a column, and the order holds after a refresh; add a deal from a column; win a deal, which makes the contact a customer, then move it back, which reverts them; a stage-change entry appears in the timeline; Won and Lost show only the last 90 days |
| `dashboard.spec.ts` | The line chart, bar chart, funnel and pipeline visual render; the headline figures match `/api/dashboard`; winning a deal updates "won this month"; a new follow-up appears in the list |
| `persistence.spec.ts` | Changes survive a page reload |
| `theme.spec.ts` | A fresh browser opens in light mode; the toggle switches to dark mode, which changes the page and panel colors on the dashboard and the pipeline at once; the mode is kept after a reload and on another page; with the app's own code held back, index.html alone applies a saved dark mode; form and delete dialogs open on the dark panel; the toggle switches back to light, which is kept too (R-THEME-1 to R-THEME-5) |

### 3.6 Manual acceptance check

Before a change is called done, a person runs `npm run seed` and `npm run dev`, and works through this list in Chrome with the console open, the way a salesperson would. The result is recorded in `docs/STATUS.md`.

1. The dashboard loads with all charts and figures and looks on brand. The numbers make sense against the pipeline.
2. On each table: search, sort both ways, add a record, edit it, delete it, and read the delete dialog's counts.
3. On contacts: filter by each status.
4. Open an organization, a contact and a deal, and follow every link between them.
5. Log a note, a call and an email, one linked to both a contact and a deal. Add a follow-up due tomorrow and check it on the dashboard, then mark it done.
6. On the pipeline: drag a deal through each stage to Won, and check the totals, the contact's new status and both timelines. Drag it back out and check the contact reverts. Reorder cards in a column, then refresh.
7. Try to save each form with required fields missing and with a bad email.
8. Refresh, stop and restart the app, and check every change is still there. Run `npm run seed` and check the sample data is back.
9. Look at every screen at 1440px and 1024px wide for layout, spacing, type, colors and alignment, against the `brand` skill. Compare the dashboard and pipeline side by side with `docs/mockups/final-dashboard.png` and `final-pipeline.png`.
10. Switch to dark mode and repeat step 9's look at every screen, including dialogs, toasts, menus, charts and their tooltips. Reload and check it stays dark with no flash of light mode, then switch back and check light mode is unchanged.
11. The console shows no errors or warnings at the end.

## 4. Open questions

- Sign-in, several people sharing the same data, and a record of who did what.
- Making Accountable available to people beyond the computer it runs on.
