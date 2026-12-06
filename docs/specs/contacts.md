# Contacts

The contact record, including leads (contacts with the lead status). Its fields, table columns and status filter, page and delete rule are in `records.md` (R-REC, R-TBL-5, R-TBL-6, R-PAGE-2, R-DEL-3). How a won deal changes a contact's status is in `deals.md` (R-STG-4, R-STG-7). Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Data model

```
contacts
  id, name NOT NULL, email, phone, job_title,
  status NOT NULL CHECK IN ('lead','qualified','customer'),
  organization_id NULL -> organizations.id ON DELETE SET NULL,
  created_by NOT NULL -> users.id, updated_by NOT NULL -> users.id   -- R-WHO-1
```

## API

| Method and path | Purpose |
|---|---|
| `GET /contacts?status=` | List, with `organization_name` |
| `POST`, `GET`, `PATCH`, `DELETE /contacts[/{id}]` | Create, detail with `organization`, `deals` and who added and last changed it, update, delete |
| `GET /contacts/{id}/delete-preview` | `{deals: n, activities: n}` |
| `GET /contacts/{id}/timeline` | Activities and events, newest first |

## Tests

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `contacts.spec.ts` | The same table actions; the status filter; the contact page shows its organization, deals and timeline; deleting keeps its deals and removes its activities |
