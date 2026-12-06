# Plan: sign-in, search and a user menu

How to build `intent.md`. The product as it will be is in `docs/spec.md` and the area files, mainly `docs/specs/users.md` (R-AUTH, R-USER, R-WHO), `search.md` (R-SRCH), `platform.md` (R-RUN, R-DEPLOY, R-SEED-7) and `visual-design.md` (R-THEME).

## Files that change

The files are split into five parts. No file belongs to more than one part, so each part can be built by a different agent. Where one part needs something from another (a dependency, a router registered, regenerated API types), the owner does it, and Order of work says when.

### New dependencies

Each one replaces code we would otherwise write and maintain ourselves. Part E adds all of them in step 1.1, so no other part edits a manifest or lock file.

| Package | Where | Why |
|---|---|---|
| `alembic` | backend | Versioned migrations that run at startup on SQLite and Postgres (R-RUN-3). Its batch mode handles SQLite's limited `ALTER TABLE`, which is the hard part to write by hand. It is SQLAlchemy's own migration tool |
| `psycopg[binary]` | backend | The Postgres driver SQLAlchemy needs to reach Supabase. There is no Postgres without a driver |
| `pyjwt[crypto]` | backend | Checks Supabase's tokens: the signature against the project's public keys (`PyJWKClient`, with caching), the expiry and the claims. The test stand-in uses it to sign tokens. Writing our own token checks would be a security risk |
| `@supabase/auth-js` | frontend | Supabase's own sign-in client: password sign-in, keeping the session in `localStorage`, renewing the token before it runs out, and signing out. This is the auth part of `@supabase/supabase-js` alone, without the database, storage and realtime clients we don't use |
| `@radix-ui/react-dropdown-menu` | frontend | The user menu (R-USER-4, R-USER-5): keyboard use, focus return and radio items. The spec already names Radix for menus, but only the dialog package is installed |

No package for reading `.env`: `config.py` reads its plain `KEY=value` lines itself, about ten lines, and real environment variables win.

### Part A: backend platform and sign-in

| File | Change |
|---|---|
| `backend/app/config.py` | Reads `.env` (outside test mode), `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `DATABASE_URL`. `load_settings(use_database_url=False)`: SQLite from `ACCOUNTABLE_DB` unless `npm start` asks for `DATABASE_URL`. Test mode ignores all three Supabase settings. Stops with the setting's name when one is missing (R-RUN-7) |
| `backend/app/db.py` | Postgres pool settings (`pool_pre_ping`, a small pool for Supabase's session pooler). `migrate(engine)` runs the migrations through Alembic's API, stamping a pre-change SQLite file at the baseline first. `is_sqlite(url)` for the seed |
| `backend/app/auth.py` (new) | `TokenChecker`: checks a bearer token against a key source and returns `{id, email, name}`, the name falling back to the email (R-USER-1). Two key sources: Supabase's JWKS (cached) and the test key |
| `backend/app/deps.py` | `get_user`: reads `Authorization`, checks it, adds or updates the person (only when the name or email changed), and gives `401 Not signed in` otherwise. `User` annotated type |
| `backend/app/main.py` | Runs `migrate` then seeds an empty database at startup. Adds `get_user` to every router as a dependency, apart from health, `/auth/config` and the test routes (R-AUTH-4). Serves `frontend/dist` with the `index.html` fallback for any path outside `/api` (R-DEPLOY-5). Registers `me`, `testing_auth` and, in phase 2, `search` |
| `backend/app/serve.py` (new) | What `npm start` runs: `load_settings(use_database_url=True)`, then `uvicorn.run` on `0.0.0.0` and `PORT` (default 8000). It is Python, so it works the same in Windows' shell and on Render |
| `backend/app/services/users.py` (new) | `upsert(conn, person)`; `SAMPLE_DATA` and the two test users as constants |
| `backend/app/routers/me.py` (new) | `GET /api/me`, `GET /api/auth/config` |
| `backend/app/routers/testing_auth.py` (new) | The test-mode stand-in for Supabase Auth, under `/api/test/supabase/auth/v1/`: the endpoints `@supabase/auth-js` calls for password sign-in, token renewal, the user and sign-out. Signs tokens with a key made at startup. Accepts the two test users with any password |
| `backend/tests/conftest.py` | Overrides `get_user` with Test User by default; an `anon_client` fixture without the override. Creates the tables with `create_all`, not the migrations, to keep each test fast |
| `backend/tests/test_auth.py`, `test_users.py`, `test_config.py`, `test_static.py` (new) | See Proof |

### Part B: backend data, who added it and search

| File | Change |
|---|---|
| `backend/app/tables.py` | `users` table; `created_by` and `updated_by` on organizations, contacts, deals and activities. `updated_at` keeps its `onupdate`, but renumbering sets it to itself (below) |
| `backend/migrations/` (new: `env.py`, `script.py.mako`, `versions/0001_baseline.py`, `versions/0002_users_and_who.py`) | 0001 is the schema as on `main`. 0002 adds `users`, the Sample data user, and the four pairs of columns, filling existing rows with `sample-data` before making them `NOT NULL` (batch mode on SQLite). `env.py` takes its connection from the caller and its metadata from `tables.py` |
| `backend/app/schemas.py` | `created_at`, `created_by_name`, `updated_at`, `updated_by_name` on detail and timeline responses; `Me`, `AuthConfig`, and in phase 2 `SearchResults` and its items |
| `backend/app/services/common.py` | `insert_row` and an `update_row` helper take the person and set `created_by` and `updated_by`. A `who_columns` helper joins `users` twice to give the two names |
| `backend/app/services/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `timeline.py` | Each write takes `user_id`. Details and timeline activities carry the names. In `deals.py`, `_promote_contact` and `_revert_contact` set the contact's `updated_by` (R-WHO-4), and `renumber` and `_write_order` leave `updated_by` and `updated_at` alone on the cards that shift |
| `backend/app/routers/organizations.py`, `contacts.py`, `deals.py`, `activities.py`, `pipeline.py` | Pass `user.id` to the services |
| `backend/app/services/search.py`, `backend/app/routers/search.py` (new, phase 2) | `GET /api/search` (R-SRCH-1 to R-SRCH-3): `lower(name) LIKE lower(:q)` with `%`, `_` and `\` escaped, starts-with first, 5 per type |
| `backend/app/seed.py` | Adds the Sample data user and gives it every record (R-SEED-7). `--reset` refuses a non-SQLite URL (R-RUN-4). Reset empties the tables rather than dropping them, so the migration history stays true |
| `backend/app/routers/testing_reset.py` | Also puts back the two test users |
| `backend/tests/factories.py` | Builders fill in `created_by` and `updated_by` |
| `backend/tests/test_crud.py`, `test_seed.py`, `test_persistence.py`, `test_stages.py`, `test_pipeline.py`, `test_db.py` | Updated for the new columns and signatures; new cases in Proof |
| `backend/tests/test_who.py`, `test_migrations.py`, `test_search.py` (new) | See Proof |

### Part C: frontend shell, sign-in and user menu

| File | Change |
|---|---|
| `frontend/src/features/auth/session.ts` (new) | The only code that uses `@supabase/auth-js`. Fetches `/api/auth/config`, turns the stand-in's relative address into a full one on this origin, and creates the client. `getToken()`, `signIn()`, `signOut()`, `onChange()` |
| `frontend/src/features/auth/AuthGate.tsx` (new) | Shows `SignInPage` until there's a session, then the app at the same address (R-AUTH-1). Shows the session-ended message after a `401` (R-AUTH-5) |
| `frontend/src/features/auth/SignInPage.tsx`, `auth.css` (new) | The sign-in screen in `users.md` |
| `frontend/src/features/auth/api.ts` (new) | `useMe()` for `/api/me` |
| `frontend/src/features/auth/UserMenu.tsx` (new, phase 3) | Initials button and Radix dropdown: name, email, the Light, Dark and System radio items, Sign out (R-USER-4, R-USER-5, R-THEME-2, R-AUTH-6) |
| `frontend/src/lib/initials.ts` (new) | R-USER-2 |
| `frontend/src/lib/theme.ts` | Phase 3: the `system` choice, working out the mode from `prefers-color-scheme`, following it while System is chosen (R-THEME-7) |
| `frontend/index.html` | Phase 3: the inline script understands `system` (R-THEME-4) |
| `frontend/src/ui/ThemeToggle.tsx`, `ThemeToggle.test.tsx` | Deleted in phase 3 |
| `frontend/src/api/client.ts` | Adds `Authorization: Bearer` from `session.getToken()`. A `401` tells the session it has ended |
| `frontend/src/api/hooks.ts` | Exports a way to clear the query cache on sign-out |
| `frontend/src/main.tsx`, `App.tsx` | Wrap the routes in `AuthGate` |
| `frontend/src/AppShell.tsx` | Phase 2: drops its own `GlobalSearch` and imports `features/search/GlobalSearch`. Phase 3: `UserMenu` at the right end in place of `ThemeToggle` |
| `frontend/src/theme/global.css` | Phase 2: removes the old `.search-results` styles. Phase 3: top bar spacing for the initials button |
| `frontend/src/test/render.tsx`, `setup.ts`, `fetchMock.ts` | Render as a signed-in Test User by default; mock `session.ts` |
| `frontend/src/App.test.tsx`, `AppShell.test.tsx`, `api/client.test.ts`, `lib/theme.test.ts` | Updated; the search cases leave `AppShell.test.tsx` for part D |
| `frontend/src/features/auth/*.test.tsx`, `lib/initials.test.ts` (new) | See Proof |

### Part D: frontend records, search and API types

| File | Change |
|---|---|
| `frontend/src/api/openapi.json`, `schema.d.ts` | Regenerated with `npm run gen:api` after each backend phase |
| `frontend/src/api/types.ts` | Named types for `Me`, `AuthConfig`, `SearchResults` |
| `frontend/src/ui/AddedBy.tsx` (new) | "Added by … · date" and, if changed since, "Last changed by … · date" (R-WHO-2) |
| `frontend/src/features/organizations/OrganizationDetail.tsx`, `contacts/ContactDetail.tsx`, `deals/DealDetail.tsx` | `AddedBy` at the foot of the details panel |
| `frontend/src/features/activities/Timeline.tsx` | The name after the date on activities (R-WHO-3) |
| `frontend/src/features/search/GlobalSearch.tsx`, `api.ts`, `search.css` (new, phase 2) | The combobox from `search.md`, using `/api/search` with a 150ms pause and `placeholderData` to keep the last results |
| `frontend/src/features/**/*Detail.test.tsx`, `activities/Timeline.test.tsx` | Who added it |
| `frontend/src/ui/AddedBy.test.tsx`, `features/search/GlobalSearch.test.tsx` (new) | See Proof |

### Part E: tooling, deployment and end-to-end tests

| File | Change |
|---|---|
| `pyproject.toml`, `uv.lock`, `frontend/package.json`, `package-lock.json` | The new dependencies. pytest `--durations=10` and Vitest `slowTestThreshold: 1000` so slow tests show up |
| `package.json` | `build` (`npm -w frontend run build`), `start` (`uv run python -m backend.app.serve`), `dev:test` (the test-mode app on ports 8002 and 5175 with a temp database, for ui-check) |
| `frontend/vite.config.ts` | `slowTestThreshold` |
| `.env.example` (new) | The three settings with placeholders, and where to find each one in Supabase (the session pooler string for `DATABASE_URL`) |
| `render.yaml` (new) | One free web service: build, `npm start`, health check `/api/health`, the three settings with `sync: false` |
| `playwright.config.ts` | A `setup` project that signs in as Test User and saves the session; the other tests depend on it and start with it |
| `e2e/auth.setup.ts` (new) | That sign-in, through the screen |
| `e2e/fixtures.ts` | `Api` sends the saved token; a `signedOut` page; `signInAs(page, user)` |
| `e2e/smoke.spec.ts`, `layout.spec.ts`, `theme.spec.ts` | Updated: see Proof |
| `e2e/auth.spec.ts`, `who.spec.ts`, `search.spec.ts` (new) | See Proof |
| `.claude/agents/ui-check.md` | Uses `npm run dev:test` at `http://localhost:5175`, signs in as Test User, picks the theme in the user menu |
| `docs/STATUS.md` | Updated after each phase |

## Order of work

Each step names its part. Steps in the same row of a phase can run at the same time. Every phase ends with `npm run check` passing.

### Phase 1: sign-in and the database

1. **E.** Add the dependencies, the `build`, `start` and `dev:test` scripts, `.env.example` and the slow-test settings. Nothing else changes yet, so `npm run check` still passes.
2. **A and B, side by side.**
   - **A:** `config.py`, `db.py` (`migrate`), `auth.py`, `deps.py`, `services/users.py`, `routers/me.py`, `routers/testing_auth.py`, `serve.py`, `conftest.py`, and in `main.py`: migrations at startup, `get_user` on the routers, static files. Tests: `test_auth.py`, `test_users.py`, `test_config.py`, `test_static.py`.
   - **B** commits the `users` table in `tables.py` and the `Me` and `AuthConfig` schemas first, so A can build on them. Then B does the rest of `tables.py`, both migrations, `common.py`, every service and record router, `schemas.py`, `seed.py`, `testing_reset.py`, `factories.py`. Tests: `test_who.py`, `test_migrations.py` and the updated old tests. B works against A's `User` type and `get_user`, agreed first as `User(id: str, email: str | None, name: str)`.
   - When both are in: all pytest tests pass, and every test runs in under a second.
3. **D.** `npm run gen:api`, `types.ts`.
4. **C and D, side by side.**
   - **C:** `session.ts`, `AuthGate`, `SignInPage`, `client.ts`, `hooks.ts`, `main.tsx`, `App.tsx`, the test helpers.
   - **D:** `AddedBy`, the three detail pages, `Timeline`.
5. **E.** `auth.setup.ts`, the Playwright setup project, the `fixtures.ts` changes, `auth.spec.ts` (without sign-out, which needs the menu) and `who.spec.ts`. Every old end-to-end test passes signed in. Update `ui-check.md`.
6. **E.** `render.yaml`. Then success criterion 6 by hand: `npm run build`, `npm start` with all three settings in `.env`, sign in against Supabase, and check the database was migrated and seeded.
7. Run the ui-check agent on `npm run dev:test` for the sign-in screen and the "Added by" lines, in both modes. Update `STATUS.md`.

### Phase 2: search

1. **B.** `services/search.py`, `routers/search.py`, the `SearchResults` schemas, `test_search.py`. **A** registers the router in `main.py`.
2. **D.** `npm run gen:api`, then `GlobalSearch`, its `api.ts` and `search.css`, and `GlobalSearch.test.tsx`. **C**, at the same time: `AppShell.tsx` imports it and drops the old one, `global.css` loses the old styles, and the search cases leave `AppShell.test.tsx`.
3. **E.** `search.spec.ts`; `smoke.spec.ts` still finds the search field.
4. ui-check on the search dropdown in both modes and at 1024px. Update `STATUS.md`.

### Phase 3: the user menu

1. **C.** `lib/initials.ts`, the `system` choice in `lib/theme.ts` and `index.html`, `UserMenu`, `AppShell.tsx` (the menu in place of the toggle), `global.css`, deleting `ThemeToggle`. Tests: `initials.test.ts`, `theme.test.ts`, `UserMenu.test.tsx`, `AppShell.test.tsx`.
2. **E.** `theme.spec.ts` through the menu, with System on an emulated device; sign-out in `auth.spec.ts`; the top bar at 1024px in `layout.spec.ts`. `ui-check.md` picks the theme in the menu.
3. ui-check on every screen in Light, Dark and System, at 1440px and 1024px. The manual acceptance check in `docs/specs/testing.md`. Read `git diff main...HEAD` against this plan and the spec, and record any differences in `STATUS.md`.

Deploying to Render happens at Deploy, after review, following `docs/IMPROVE.md`: create the service from `render.yaml`, enter the three settings, and sign in at the `onrender.com` address.

## Risks

- **Signing keys.** The backend checks tokens against the Supabase project's public keys, which needs asymmetric signing keys (ES256 or RS256). If the project still uses the old shared secret (HS256), turn on the new signing keys in Supabase's dashboard first. Don't add the secret to the settings. Check this before phase 1 step 2.
- **Where the full name lives.** It isn't certain which `user_metadata` field Supabase's dashboard fills in for a person's display name. `auth.py` reads `full_name`, then `name`, then `display_name`, then falls back to the email. Check against a real user in step 6, and keep only the fields that are used.
- **Render can't reach Supabase's direct database address.** That address is IPv6 only and Render's free plan has no IPv6, so `DATABASE_URL` must be the session pooler string (port 5432), not the transaction pooler (port 6543), which breaks prepared statements. `.env.example` says so.
- **Render's build needs Node and Python.** Render's Python runtime installs uv projects from `uv.lock`, and Node should be on the image, but this needs checking at step 6. If Node isn't there, the fallback is a short `Dockerfile` and `runtime: docker` in `render.yaml`, recorded in `STATUS.md`.
- **The free plan sleeps.** After 15 minutes idle the first request takes about a minute, and migrations run again on each wake. They do nothing once the database is at the latest version, so they are cheap.
- **Old dev databases.** `data/accountable.db` was made with `create_all` and has no Alembic history. `migrate` stamps any database that has tables but no history at 0001, then upgrades it. `test_migrations.py` covers this with a file built from 0001.
- **The migrations and `tables.py` drifting apart.** The tests build their tables with `create_all`, for speed, so a missing migration wouldn't show in them. `test_migrations.py` compares the migrated schema with `tables.py` using Alembic's autogenerate comparison, and fails on any difference.
- **Supabase in the tests.** If `.env` has the settings, a careless change could make the tests use them. Test mode ignores them in `config.py`, `test_config.py` checks it with them set, the e2e fixture fails on any request off the machine, and CI runs with no `.env` at all.
- **The stand-in drifting from Supabase.** The stand-in only answers the few endpoints `@supabase/auth-js` calls, in its version's shapes. Pin the package's minor version. Step 6 is the check against real Supabase.
- **One write per request.** Adding or updating the person on every request would add a database write each time, slow over the pooler. `get_user` writes only when the id is new or the name or email changed, and remembers the people it has seen during the process's life.
- **`updated_at` on renumbered cards.** The `onupdate` on `updated_at` would stamp every card that shifts in a move, against R-WHO-4. Renumbering sets `updated_at` to its own value, and `test_who.py` checks it.
- **Postgres differences.** Times stay ISO text and every query goes through SQLAlchemy Core, so they should behave the same. The places to check in step 6 are sorting with `func.lower`, `LIKE` with escapes, and `ON DELETE` behavior. The tests don't run on Postgres (R-RUN-6), so step 6 is the only check.
- **The dashboard's "today" on Render is UTC.** This is out of scope (an open question in `spec.md`), but evening users in the Americas will see tomorrow's date. Note it in `STATUS.md` after deploying.
- **ui-check can't press Enter.** Its guard refuses the Enter key, so it signs in by clicking "Sign in". The guard needs no change.
- **Time.** Every service write function gains an argument, which touches every backend test. Do it in one sweep in phase 1 step 2 (part B), not one file at a time over several steps.

## Proof

Each requirement is covered by at least one test. Test names mention the requirement IDs.

### Unit tests: pytest (`backend/tests/`)

| File | Proves |
|---|---|
| `test_auth.py` (new) | Every route found by walking `app.routes` answers `401` with no token, a malformed one, one signed with the wrong key and an expired one; health, `/auth/config` and the test routes answer without one; a `created_by` in a body is ignored; the Supabase key source is tested with a local JWKS, never the network (R-AUTH-4) |
| `test_users.py` (new) | First request adds the person; a changed name or email is updated and shows on old records; no write when nothing changed; the name falls back through the metadata fields to the email (R-USER-1, R-USER-3) |
| `test_who.py` (new) | Create and change set who and when for each record type; a move changes only the dragged deal, and the shifted cards keep `updated_by` and `updated_at`; a win and a reopen give the contact's change to the mover; marking done is a change (R-WHO-1, R-WHO-4) |
| `test_config.py` (new) | Test mode ignores the Supabase settings and `DATABASE_URL`; dev uses SQLite with `DATABASE_URL` set; `use_database_url` uses it; a missing setting stops with its name; `.env` is read, and real environment variables win (R-RUN-7, R-DEPLOY-2) |
| `test_static.py` (new) | With a fake `frontend/dist`, `/`, `/deals/3` and an asset are served, and an unknown `/api/...` path is a JSON `404`, not `index.html` (R-DEPLOY-1, R-DEPLOY-5) |
| `test_migrations.py` (new) | Migrating an empty SQLite file matches `tables.py` exactly; a 0001-era file with data keeps it and gives it to Sample data; a file with tables and no history is stamped and upgraded (R-RUN-3) |
| `test_search.py` (new) | Part of a name in any case for each type; starts-with first, then alphabetical; at most 5; `%` and `_` literal; trimmed; empty; too long is `422` (R-SRCH-1 to R-SRCH-3) |
| `test_seed.py` | Every sample record is by Sample data; `--reset` refuses a Postgres URL (R-SEED-7, R-RUN-4) |
| `test_persistence.py` | Startup migrates and seeds a missing file, and doesn't reseed one with data (R-RUN-3) |
| `test_crud.py` | Detail responses carry the two names and times (R-WHO-1) |
| All other existing pytest files | Pass unchanged in what they check, with the new signatures |

### Unit tests: Vitest (`frontend/src/`)

| File | Proves |
|---|---|
| `features/auth/AuthGate.test.tsx` (new) | Signed out shows the sign-in screen at the same address; signing in shows that page; a `401` brings back the screen with the session message (R-AUTH-1, R-AUTH-5) |
| `features/auth/SignInPage.test.tsx` (new) | Sign-in calls the session; the wrong-password and no-connection messages; the password is cleared; the button waits; email has the focus (R-AUTH-2) |
| `features/auth/UserMenu.test.tsx` (new) | Initials, name and email; the theme ticked and changed; Sign out clears the cache and the session; keyboard opening and Escape returning focus (R-USER-4, R-USER-5, R-THEME-2, R-AUTH-6) |
| `lib/initials.test.ts` (new) | Every case in R-USER-2 |
| `lib/theme.test.ts` | `system` stored and read; System follows `prefers-color-scheme` and its changes, and stops when Light or Dark is picked (R-THEME-1, R-THEME-3, R-THEME-7) |
| `api/client.test.ts` | The token is sent; a `401` ends the session (R-AUTH-4, R-AUTH-5) |
| `ui/AddedBy.test.tsx` (new) | The added line always; the changed line only when changed since (R-WHO-2) |
| `features/activities/Timeline.test.tsx`, the three `*Detail.test.tsx` | Who added it is shown (R-WHO-2, R-WHO-3) |
| `features/search/GlobalSearch.test.tsx` (new) | Groups in order, empty groups left out, the empty message, arrows with wrapping, Enter on highlighted and first, click, Escape, Ctrl+K and Cmd+K, combobox roles (R-SRCH-1, R-SRCH-4 to R-SRCH-8) |
| `AppShell.test.tsx` | The top bar has the search field, "Add deal" and the initials button, and no theme toggle |

Both runners keep at least 80% coverage, and no unit test takes a second or more on this computer (the slow-test reports show the slowest).

### End-to-end tests: Playwright (`e2e/`)

| File | Proves |
|---|---|
| `auth.setup.ts` (new) | Signing in through the screen as Test User works, and the session is saved for the other tests |
| `auth.spec.ts` (new) | Signed out, every route shows the sign-in screen and `/api/deals` is `401`; a wrong password; signing in on a deal's address opens it; a reload keeps the session; Sign out shows the screen, and Back shows no data (R-AUTH-1 to R-AUTH-6, success criterion 2) |
| `who.spec.ts` (new) | Test User adds a contact and an activity and they show "Added by Test User"; Second User edits the contact and it shows "Last changed by Second User"; a sample record shows Sample data (R-WHO-2, R-WHO-3, R-WHO-5, success criterion 3) |
| `search.spec.ts` (new) | An organization, a contact and a deal found by part of the name in mixed case; arrows and Enter open a contact; a click opens a deal (R-SRCH-1 to R-SRCH-4, success criterion 4) |
| `theme.spec.ts` | Dark, Light and System from the menu; System follows an emulated device; kept after a reload and on the sign-in screen; no flash with a saved `system` (R-THEME-1 to R-THEME-5, R-THEME-7, success criterion 5) |
| `layout.spec.ts` | No sideways scrolling at 1024px, the sign-in screen included, and the top bar fits |
| `smoke.spec.ts` and every other existing spec | Pass signed in, with no request off the machine, so nothing touches Supabase |

### Success criteria

1. `npm run check` passes with and without a `.env` holding the Supabase settings: run it both ways at the end of each phase. The e2e fixture fails on any request off the machine, and `test_config.py` covers the backend.
2. `auth.spec.ts` and `test_auth.py`.
3. `who.spec.ts`, `test_who.py` and `AddedBy.test.tsx`.
4. `search.spec.ts` and `test_search.py`.
5. `theme.spec.ts` and `theme.test.ts`.
6. By hand, phase 1 step 6 and step 15 of the manual acceptance check: `npm run build` and `npm start` on this computer, signed in against Supabase, with the result recorded in `STATUS.md`.
