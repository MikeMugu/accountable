# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it is built and how it is tested. It is the authority on the product. Where the code and the spec disagree, one of them is wrong and gets fixed.

This file is a short summary of the whole product, with an index. The detail lives in one file per area in `docs/specs/`. Read this file first, then only the area files a change touches.

Each change to the product has its own folder, `docs/changes/<branch name>/`, with an `intent.md` (what the change is for) and a `plan.md` (how to build it). Those describe the change, not the product. When a change is done, the spec is updated so it describes the product with the change in it: this file if the summary changes, and every area file the change affects. The stack is in `docs/TECH_STACK.md`, and the look follows the `brand` skill.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer, like a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

It has five sections: the Dashboard (the landing page), Organizations, Contacts, Deals and the Pipeline board. It keeps four kinds of record: organizations, contacts, deals and activities.

### Users and systems

- One salesperson, using Accountable on their own computer every day. The rest of the sales team joins later.
- No other systems are involved.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, and needs no internet connection to use.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the data to the sample data, to start again from scratch.

## Index

Each requirement has an ID so that tests and `STATUS.md` can refer to it.

| File | Covers | Requirement IDs |
|---|---|---|
| `docs/specs/platform.md` | Running the app, sample data, architecture, libraries, data model conventions, backend and frontend layout, API conventions | R-RUN, R-SEED |
| `docs/specs/records.md` | Records and fields, forms, tables, record pages, deleting, dialogs | R-REC, R-TBL, R-DEL, R-PAGE |
| `docs/specs/organizations.md` | The organization's data model and API | |
| `docs/specs/contacts.md` | The contact's data model and API | |
| `docs/specs/deals.md` | Stages and probability, the deal's data model and API | R-STG |
| `docs/specs/activities.md` | Activities, follow-ups, timelines and system entries | R-ACT |
| `docs/specs/pipeline.md` | The pipeline board | R-PIPE |
| `docs/specs/dashboard.md` | The dashboard | R-DASH |
| `docs/specs/visual-design.md` | Tokens, colors, type, layout, tone, light and dark mode | R-THEME |
| `docs/specs/testing.md` | Test principles, commands, setup and the manual acceptance check | |

## Not in the product

Accountable does not have: sign-in, user accounts or several users; a record of who did what; access from beyond the computer it runs on; following the device's own light or dark setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data. The layout targets screens 1280px wide and wider, and must still work at 1024px.

## Open questions

- Sign-in, several people sharing the same data, and a record of who did what.
- Making Accountable available to people beyond the computer it runs on.
