# Deals

The deal record and its stages. Its fields, the deal form, table columns, page and delete rule are in `records.md` (R-REC, R-TBL-6, R-PAGE-3, R-DEL-4). The board is in `pipeline.md`. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

### Stages and probability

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

## Design

### Data model

```
deals
  id, name NOT NULL,
  stage NOT NULL CHECK IN ('new','qualified','proposal','negotiation','won','lost'),
  value INTEGER NOT NULL CHECK >= 0,
  probability INTEGER NOT NULL CHECK 0..100,
  close_date NULL,
  position INTEGER NOT NULL,               -- order within its stage column
  furthest_stage NOT NULL,                 -- furthest open stage reached, for the funnel
  organization_id NULL -> organizations.id ON DELETE SET NULL,
  contact_id NULL -> contacts.id ON DELETE SET NULL,
  created_by NOT NULL -> users.id, updated_by NOT NULL -> users.id   -- R-WHO-1
```

- When a stage change makes a contact a customer or reverts them (R-STG-4, R-STG-7), the contact's `updated_by` is the person who changed the deal's stage (R-WHO-4).
- R-STG-7 uses the latest `became_customer` event for that deal and contact to find the status to go back to, and records a `customer_reverted` event. If there is no such event, the win didn't change the contact's status, so nothing is reverted.

### API

| Method and path | Purpose |
|---|---|
| `GET /deals` | List, with organization name, contact name and `is_late` |
| `POST`, `GET`, `PATCH`, `DELETE /deals[/{id}]` | The detail includes who added and last changed it. A PATCH that changes `stage` runs the stage-change rules |
| `GET /deals/{id}/delete-preview` | `{activities: n}` |
| `GET /deals/{id}/timeline` | Activities and events, newest first |

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_stages.py` | Probability reset on a stage change (R-STG-1); a hand-set probability kept across other edits (R-STG-2); the stage-change event and its text (R-STG-3); won makes the contact a customer, with an event, and doesn't when they already are one (R-STG-4); the close date set on Won or Lost (R-STG-5); `is_late` at the boundary days (R-STG-6); reverting when a deal leaves Won, kept when the contact has another win or was edited since (R-STG-7); `furthest_stage` |

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `lib/stages.test.ts`: stage order, default probabilities, open and closed, late, and overdue versus upcoming, all at day boundaries.
- `features/deals/DealForm.test.tsx`: contacts at the chosen organization are listed first; picking a contact fills in an empty organization (R-REC-6).

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `deals.spec.ts` | The same table actions; a late deal is marked; changing the stage in the form resets the probability; deleting removes its activities from the contact's timeline |
