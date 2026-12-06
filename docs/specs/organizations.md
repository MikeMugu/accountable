# Organizations

The organization record. Its fields, table columns, page and delete rule are in `records.md` (R-REC, R-TBL-6, R-PAGE-1, R-DEL-2). Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Data model

```
organizations
  id, name NOT NULL, website, industry, notes,
  created_by NOT NULL -> users.id, updated_by NOT NULL -> users.id   -- R-WHO-1
```

## API

| Method and path | Purpose |
|---|---|
| `GET /organizations` | List, with `contact_count`, `open_deal_count`, `open_value` |
| `POST /organizations` | Create |
| `GET /organizations/{id}` | Detail, with its `contacts` and `deals`, and who added and last changed it |
| `PATCH /organizations/{id}` | Update |
| `DELETE /organizations/{id}` | Delete |
| `GET /organizations/{id}/delete-preview` | `{contacts: n, deals: n}` kept with no organization |

## Tests

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `organizations.spec.ts` | Add, search, sort, edit and delete; the organization page lists its contacts and deals; deleting keeps them with no organization |
