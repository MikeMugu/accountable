# Sign-in, users and who added what

Signing in and out, the people who use Accountable, the menu under your initials, and how each record shows who added it and who last changed it. The theme choice in the menu is in `visual-design.md` (R-THEME). How the backend checks a sign-in, and the settings it needs, are in `platform.md`. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

### Signing in and out

- **R-AUTH-1** Signed out, every page shows the sign-in screen at its own address. After signing in, that page opens, so a link to a deal still works after a sign-in.
- **R-AUTH-2** People sign in with an email and password, through Supabase Auth. A wrong email or password gets a message under the form, and the password is cleared. There is no sign-up page, no password reset and no other way to sign in. People are added, and removed, in Supabase's dashboard.
- **R-AUTH-3** A sign-in lasts across reloads and restarts of the browser, until the person signs out or Supabase can no longer renew the session.
- **R-AUTH-4** Every API route refuses a request without a valid, unexpired sign-in token, with a `401`. The only exceptions are `GET /health`, `GET /auth/config` (the public sign-in settings) and, in test mode only, the test routes. The backend takes the person from the token, never from the request body or a header the browser sets.
- **R-AUTH-5** If the API answers `401` while someone is using the app, for example because their session ran out or they were removed in Supabase, the app shows the sign-in screen with "Your session has ended. Sign in again." Signing in again returns to the same page.
- **R-AUTH-6** "Sign out" in the user menu ends the session, clears every piece of data the browser has cached, and shows the sign-in screen. The next person to sign in on that browser never sees the previous person's cached screens.
- **R-AUTH-7** Everyone who can sign in sees the same organizations, contacts, deals and activities, and can add, change and delete any of them. There are no roles or permissions.

### People

- **R-USER-1** A person's name is the full name set on their user in Supabase's dashboard. If none is set, their email is used instead.
- **R-USER-2** A person's initials come from the same name: the first letter of the first word and of the last word, in capitals ("Priya Shah" gives "PS", "Ana María López" gives "AL"). A one-word name gives one letter. When the name is an email, the part before the `@` is split on `.`, `_` and `-` first, so "priya.shah@example.com" gives "PS" and "priya@example.com" gives "P".
- **R-USER-3** If a person's name changes in Supabase, the new name shows everywhere, on old records too, once they next use the app. A person removed from Supabase can no longer sign in, but their name stays on the records they added or changed.

### The user menu

- **R-USER-4** The top bar ends with a round button showing your initials. It opens a menu with:
  - your name, and your email under it;
  - the theme: Light, Dark or System, with the current one ticked (R-THEME-2);
  - "Sign out".
- **R-USER-5** The menu works with the keyboard: Enter, Space or Down opens it, the arrow keys move through it, Enter picks, and Escape closes it and returns focus to the button.

### Who added it and who changed it

- **R-WHO-1** Each organization, contact, deal and activity records who added it and when, and who last changed it and when.
- **R-WHO-2** Each record page shows, at the foot of its details panel, "Added by Priya Shah" with the date, and, if it has been changed since, "Last changed by Sam Lee" with the date.
- **R-WHO-3** Each activity in a timeline shows who added it, beside its date.
- **R-WHO-4** A change is any save of a record's form, a drag of a deal to a new stage or place (the dragged deal only: the cards that shift to make room are not changed), marking a follow-up done, and a contact's status changing because a deal was won or reopened (R-STG-4, R-STG-7), which counts as a change by the person who moved the deal. Deleting a record leaves no trace of who deleted it.
- **R-WHO-5** Records loaded by the seed show "Sample data" as who added them and who last changed them.

## Design

### Data model

```
users
  id TEXT PRIMARY KEY,         -- the Supabase user id; 'sample-data' for the seed
  email NULL,                  -- NULL only for the Sample data user
  name NOT NULL,               -- R-USER-1, refreshed on each signed-in request
  created_at, updated_at
```

Organizations, contacts, deals and activities each also have:

```
  created_by NOT NULL -> users.id,
  updated_by NOT NULL -> users.id
```

- `users` is the only table whose id is not an integer: it is the id Supabase gives the person, so the backend can match a token to a row without a lookup in Supabase.
- On each signed-in request, the backend inserts the person into `users`, or updates their email and name if they've changed (R-USER-3). Rows are never deleted, so names stay on old records.
- A create sets `created_by`, `updated_by`, `created_at` and `updated_at` from the person and the clock. A change sets `updated_by` and `updated_at`. Both happen in the service functions, which take the person as an argument, so the rule is the same from the form, the board and the stage-change rules.
- A move renumbers `position` on the other deals in the two columns without touching their `updated_by` or `updated_at` (R-WHO-4).
- The seed creates the `sample-data` user, named "Sample data", and adds every record as that user. A database from before this change has its existing records given to the Sample data user when it is migrated.
- System entries (`events`) record no person.

### Checking the sign-in

- The browser signs in with Supabase Auth, using only the Supabase URL and the publishable key, which it gets from `GET /api/auth/config`. It sends the access token on every API call as `Authorization: Bearer <token>`, and the Supabase client renews it before it runs out.
- The backend checks the token's signature against the Supabase project's public signing keys, which it fetches from `SUPABASE_URL` and caches, and checks that it hasn't expired. It reads the user id, email and full name from the token. Nothing in the backend uses a Supabase secret key.
- `deps.py` has a `get_user` dependency that does this and returns the person. Every router except the exceptions in R-AUTH-4 depends on it.

### Test sign-in

The tests and the ui-check agent never touch Supabase and need no one's real password.

- In test mode (`ACCOUNTABLE_TEST=1`) the backend ignores the Supabase settings, even if `.env` has them. `GET /api/auth/config` points the browser at a stand-in for Supabase Auth served by the backend itself, which signs in two fixed test users, "Test User" (`test.user@example.com`) and "Second User" (`second.user@example.com`), and issues tokens signed with a key made when the backend starts. In test mode the backend accepts only those tokens.
- The stand-in exists only in test mode, as `routers/testing_auth.py`, like `testing_reset.py`.
- pytest signs in by calling the stand-in, or by overriding `get_user` where a test isn't about sign-in.

### API

| Method and path | Purpose |
|---|---|
| `GET /auth/config` | Not signed in. `{supabase_url, publishable_key}`, or the stand-in's address in test mode |
| `GET /me` | The signed-in person: `{id, name, email}` |

Detail responses for organizations, contacts, deals and activities, and the activities in a timeline, include `created_at`, `created_by_name`, `updated_at` and `updated_by_name`.

### Screens

**Sign-in screen.** No top bar. A centered white panel, 400px wide, on the page background:

- the Accountable logo and wordmark;
- "Your team's sales CRM" in Instrument Serif, in `--ink-muted`;
- the title "Sign in";
- Email and Password fields, then a full-width primary "Sign in" button, which reads "Signing in…" and is disabled while it waits;
- under the button, a message in `--raspberry-ink` when sign-in fails: "That email and password don't match." or "Can't reach the sign-in service. Check your internet connection.", or the session message from R-AUTH-5 in `--ink-muted`;
- at the foot, in `--ink-muted`: "Need an account? Ask whoever runs Accountable for your team."

The email field has the focus when the screen opens. The screen follows the saved theme.

**Initials button.** A 32px circle filled Marigold with the initials in Midnight, Instrument Sans semibold, the same in both modes. Its label is "Account menu" and its tooltip is the person's name. It sits at the right end of the top bar, after "Add deal".

**User menu.** A Radix dropdown menu, a panel with `--shadow-lift`, opening under the button and aligned to its right edge. The name is semibold in `--ink` and the email in `--ink-muted`, above a divider. "Theme" is a small `--ink-muted` heading over three radio items, each with an icon (sun, moon, monitor). Below another divider, "Sign out" with a log-out icon.

**Who added it.** On record pages, the foot of the details panel has one or two lines in `--ink-muted`, for example "Added by Priya Shah · Dec 4, 2026", with the date in mono. On a timeline activity, the name follows the date: "Dec 4, 2026 · Priya Shah".

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_auth.py` | Every route in the app refuses a missing, malformed, wrongly signed or expired token with `401`, found by walking the app's routes so a new route can't be missed; the exceptions in R-AUTH-4 answer without one; a `created_by` in a request body is ignored (R-AUTH-4); test mode ignores Supabase settings in the environment |
| `test_users.py` | A first request adds the person; a changed name or email is updated on the next request and shows on old records; the name falls back to the email (R-USER-1, R-USER-3) |
| `test_who.py` | Creating and changing each record sets who and when; a move changes the dragged deal only; a win or reopen gives the contact's change to the person who moved the deal; marking done is a change; the seed uses Sample data (R-WHO-1, R-WHO-4, R-WHO-5) |

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `lib/initials.test.ts`: names of one, two and three words, emails with and without separators, and extra spaces (R-USER-2).
- `features/auth/SignInPage.test.tsx`: signing in, the wrong-password and no-connection messages, the button disabled while waiting.
- `features/auth/AuthGate.test.tsx`: signed out shows the sign-in screen; a `401` shows it with the session message; signing in returns to the same page (R-AUTH-1, R-AUTH-5).
- `features/auth/UserMenu.test.tsx`: the initials, name and email; signing out clears the cached data (R-USER-4, R-AUTH-6).

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `auth.spec.ts` | Signed out, every page shows the sign-in screen and `/api/deals` answers `401`; a wrong password gets the message; signing in on a deal's address opens that deal; the sign-in lasts after a reload; signing out shows the sign-in screen, and Back doesn't show any data (R-AUTH-1 to R-AUTH-6) |
| `who.spec.ts` | A contact added by Test User shows "Added by Test User"; Second User edits it and it shows "Last changed by Second User"; an activity shows who added it; a sample record shows "Sample data" (R-WHO-2, R-WHO-3, R-WHO-5) |
