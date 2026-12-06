# Search

The search field in the top bar, which finds any organization, contact or deal from any page. The search box on each table is in `records.md` (R-TBL-1). Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

- **R-SRCH-1** Typing in the top bar's search field shows results in a dropdown under it, as you type. Results are grouped under Organizations, Contacts and Deals, in that order, with at most 5 in each group. A group with no results is left out.
- **R-SRCH-2** A record matches when the query appears anywhere in its name, ignoring case. Spaces at the start and end of the query are ignored, and characters such as `%` and `_` match themselves. Search ignores the case of the letters A to Z and behaves the same on SQLite and Postgres.
- **R-SRCH-3** In each group, names that start with the query come first, then the rest, each in alphabetical order ignoring case.
- **R-SRCH-4** Down and Up move through the results across the groups, and wrap at the ends. Enter opens the highlighted record's page, or the first result if none is highlighted. Clicking a result opens it too. Opening a record clears the field and closes the dropdown.
- **R-SRCH-5** Escape closes the dropdown. Clicking outside it or moving the focus away closes it too. An empty field shows no dropdown.
- **R-SRCH-6** When nothing matches, the dropdown says "No matches for “acme”."
- **R-SRCH-7** Ctrl+K, or Cmd+K on a Mac, focuses the field from any page and selects what's in it.
- **R-SRCH-8** The field is a combobox for screen readers: the dropdown is its listbox, the highlighted result is announced, and each group's heading labels its results.

## Design

- The frontend waits until typing pauses for 150ms before asking the API, and keeps showing the last results while it waits, so the list doesn't flicker. Results are cached by query with TanStack Query.
- Matching compares `lower(name)` with the lowercased query through SQLAlchemy, with the query's `%`, `_` and `\` escaped. `lower()` changes only A to Z on SQLite, so accented letters must match their case exactly on both databases, which keeps the two the same (R-SRCH-2).
- The search component is `features/search/GlobalSearch.tsx`. It knows the three record types, so it lives in a feature, not in `ui/`.

### API

| Method and path | Purpose |
|---|---|
| `GET /search?q=` | Up to 5 of each record type matching `q` (R-SRCH-2, R-SRCH-3). An empty `q` returns three empty lists. A `q` longer than 100 characters gets a `422` |

```json
{
  "organizations": [{"id": 1, "name": "Acme Corp", "industry": "Manufacturing"}],
  "contacts": [{"id": 4, "name": "Dana Acker", "organization_name": "Acme Corp"}],
  "deals": [{"id": 9, "name": "Acme renewal", "organization_name": "Acme Corp", "stage": "proposal"}]
}
```

### Screen

The dropdown is a panel 420px wide with `--shadow-lift`, opening under the search field and aligned to its left edge. It scrolls if it is taller than the window.

- Each group has a small heading in `--ink-muted`, semibold.
- Each result is one row, 40px high, with the group's nav icon, the name in `--ink` with the matching part in semibold, and a second piece of text in `--ink-muted` on the right:
  - an organization shows its industry;
  - a contact shows its organization;
  - a deal shows its organization and its stage pill.
- The highlighted result has the same ink tint as the active nav item.
- The empty message is in `--ink-muted`.

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_search.py` | Part of a name in any case finds each record type; names that start with the query come first, then alphabetical; at most 5 per type; `%` and `_` match themselves; spaces trimmed; an empty query; a query that's too long; signed out gets `401` (R-SRCH-1 to R-SRCH-3) |

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `features/search/GlobalSearch.test.tsx`: groups and their order, empty groups left out, the empty message, Down and Up with wrapping, Enter on the highlighted and on the first result, Escape, and Ctrl+K and Cmd+K focusing the field (R-SRCH-1, R-SRCH-4 to R-SRCH-7).

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `search.spec.ts` | Part of an organization's, a contact's and a deal's name, typed in mixed case, finds each one; the arrow keys and Enter open a contact's page; clicking a deal opens its page (R-SRCH-1 to R-SRCH-4) |
