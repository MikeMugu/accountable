# Activities and timelines

Activities, follow-ups and the timelines on contact and deal pages, including the system entries. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

- **R-ACT-1** An activity can be logged from a contact's page or a deal's page. The form fills in that contact or deal and lets you also pick the other kind of record. On a deal's page the deal's main contact is suggested.
- **R-ACT-2** A timeline lists the activities linked to the record and its system entries (stage changes, became a customer, no longer a customer), newest first.
- **R-ACT-3** An activity linked to both a contact and a deal shows in both timelines.
- **R-ACT-4** Activities can be edited and deleted from any timeline they appear in. System entries can't be edited or deleted.
- **R-ACT-5** An activity with a follow-up date that isn't done is a **follow-up**. It can be marked done from the timeline or from the dashboard. A follow-up is **overdue** when its date is before today, and **upcoming** otherwise.

## Design

### Data model

```
activities
  id, type NOT NULL CHECK IN ('note','call','email'),
  description NOT NULL, occurred_at NOT NULL,
  follow_up_date NULL, done INTEGER NOT NULL DEFAULT 0,
  contact_id NULL -> contacts.id ON DELETE CASCADE,
  deal_id NULL -> deals.id ON DELETE CASCADE,
  created_by NOT NULL -> users.id, updated_by NOT NULL -> users.id,   -- R-WHO-1
  CHECK (contact_id IS NOT NULL OR deal_id IS NOT NULL)

events                                      -- system timeline entries
  id, kind NOT NULL CHECK IN ('stage_changed','became_customer','customer_reverted'),
  occurred_at NOT NULL,
  from_stage NULL, to_stage NULL,
  previous_status NULL,                    -- on became_customer: status before the win
  deal_id NULL -> deals.id ON DELETE CASCADE,
  contact_id NULL -> contacts.id ON DELETE CASCADE
```

- System entries record no person, so they show no name. Marking a follow-up done is a change by the person who ticked it (R-WHO-4).
- A `stage_changed` event sets `deal_id`. A `became_customer` event sets `contact_id`, `deal_id` (so its text can name the deal) and `previous_status`. Deleting that deal deletes the entry too, which is acceptable.

### API

The contact and deal timelines are listed in `contacts.md` and `deals.md`.

| Method and path | Purpose |
|---|---|
| `POST /activities`, `GET`, `PATCH`, `DELETE /activities/{id}` | Create, read, update, delete. `done` is set through PATCH. Responses include who added and last changed it |

### Screen

Each timeline entry has an icon (note, call, email or system), the description, the date, who added it (activities only, R-WHO-3) and the linked records, plus a follow-up chip that shows the date, overdue in Raspberry, and a "Mark done" action. System entries are shown in a quieter muted style.

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_timeline.py` | Activities and events merged newest first; an activity linked to both records showing in both timelines (R-ACT-2, R-ACT-3) |

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `activities.spec.ts` | Log an activity from a deal and link it to a contact, and it shows in both timelines; edit and delete it; add a follow-up, see it on the dashboard, mark it done, and it disappears |
