# Records, tables, record pages and deleting

What organizations, contacts, deals and activities hold, and the tables, forms, record pages and delete rules shared by organizations, contacts and deals. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

### Records and fields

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

### Tables (Organizations, Contacts, Deals)

- **R-TBL-1** Every table has a search box. The search matches any of the text columns shown, ignores case, and filters as you type.
- **R-TBL-2** Clicking a column heading sorts by that column. Clicking it again reverses the order. An arrow shows the current sort.
- **R-TBL-3** Every table has an "Add" button that opens the form for a new record. Each row has edit and delete actions.
- **R-TBL-4** Clicking a row opens the record's page.
- **R-TBL-5** The Contacts table has a status filter: All, Lead, Qualified or Customer. The filter works together with the search.
- **R-TBL-6** The columns are:
  - Organizations: name, industry, website, contacts (count), open deals (count), open value.
  - Contacts: name, organization, job title, email, phone, status.
  - Deals: name, organization, main contact, stage, value, probability, close date, with a late marker on late deals.

### Deleting

- **R-DEL-1** Deleting a record always asks first. The dialog names the record and says what will happen to the records linked to it, with counts, for example "2 contacts and 3 deals will be kept, with no organization."
- **R-DEL-2** Deleting an organization keeps its contacts and deals and clears their organization.
- **R-DEL-3** Deleting a contact keeps its deals and clears their main contact. It deletes the activities linked to the contact, including activities that are also linked to a deal.
- **R-DEL-4** Deleting a deal deletes the activities linked to it, including activities that are also linked to a contact, and deletes its stage-change entries.
- **R-DEL-5** Deleting an activity asks first and removes it from every timeline it appears in.

### Record pages

- **R-PAGE-1** The organization page shows its details, its contacts and its deals. Each contact and deal links to its own page.
- **R-PAGE-2** The contact page shows the contact's details, a link to its organization, its deals, and its timeline.
- **R-PAGE-3** The deal page shows the deal's details, links to its organization and main contact, and its timeline.
- **R-PAGE-4** Each page has edit and delete actions. After a delete, the app goes back to the record's table.
- **R-PAGE-5** Each page shows who added the record and who last changed it (R-WHO-2, in `users.md`).

## Design

### Delete rules in the database

- The foreign keys carry out the delete rules in R-DEL-2 to R-DEL-4. The `ON DELETE CASCADE` on both activity links deletes an activity when either of its records is deleted.

### Screens

**Tables.** The page header has the title, a record count, a search field and the Add button. On Contacts, a segmented control for the status filter sits beside the search. The table is a white panel with a sticky header row, sortable headings that show an arrow, and a row highlight on hover. The edit and delete icon buttons show on hover and keyboard focus. Late deals show a Raspberry "Late" pill next to the close date, which is also shown in Raspberry text.

**Record pages.** The title is the record name, and the header also has its pill (status or stage) and the Edit and Delete buttons. The page has two columns:

- The left column, 4 of 12, holds a details panel and a linked records panel. The foot of the details panel says who added the record and who last changed it (R-WHO-2).
- The right column, 8 of 12, holds the timeline with "Log activity" at the top.

Timeline entries are described in `activities.md`.

**Dialogs.** Forms and delete confirmations are centered panels over `--backdrop` (Midnight at 40% in light mode, black at 60% in dark mode), with focus kept inside the dialog. Each field's error shows under the field in Raspberry-ink, and the first invalid field gets the focus. In a delete dialog, the delete button is filled Raspberry and the Cancel button is the default.

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_validation.py` | Required fields for each record (R-REC-1); email format (R-REC-2); value and probability limits (R-REC-3); the website scheme (R-REC-4); defaults (R-REC-5); an activity needing a contact or a deal; the shape of 422 responses |
| `test_crud.py` | Create, read, update and delete for each resource; 404 for missing records; list fields such as `contact_count`, `open_value` and `is_late`; detail responses include who added and last changed the record |
| `test_delete.py` | Every delete rule (R-DEL-2 to R-DEL-5), including an activity linked to both records deleted from either side; the counts in each `delete-preview` |

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `lib/validation.test.ts`: each Zod schema accepts valid input and gives the expected message for each invalid field.
- `ui/DataTable.test.tsx`: search across columns ignores case; sorting by heading and reversing, with text sorted ignoring case; the contacts status filter combined with search (R-TBL-1, R-TBL-2, R-TBL-5).
- `ui/ConfirmDelete.test.tsx`: the dialog names the record and the linked records for each type, and Cancel is the default (R-DEL-1).
- `ui/form/RecordForm.test.tsx`: errors show next to the fields, and the first invalid field gets focus.
- `ui/AddedBy.test.tsx`: shows who added the record, and who last changed it only when it has changed since (R-PAGE-5).

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `validation.spec.ts` | Each form refuses to save without its required fields and names them; a bad email; an activity with no contact or deal |
