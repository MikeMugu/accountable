# Spec: Accountable

This spec describes Accountable as it stands today: what it does, how it is built and how it is tested. It is the authority on the product. Where the code and the spec disagree, one of them is wrong and gets fixed.

This file is a short summary of the whole product, with an index. The detail lives in one file per area in `docs/specs/`. Read this file first, then only the area files a change touches.

Each change to the product has its own folder, `docs/changes/<branch name>/`, with an `intent.md` (what the change is for) and a `plan.md` (how to build it). Those describe the change, not the product. When a change is done, the spec is updated so it describes the product with the change in it: this file if the summary changes, and every area file the change affects. The stack is in `docs/TECH_STACK.md`, and the look follows the `brand` skill.

## The product

### Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

### What Accountable is

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for a small team, shared on the web, like a private Salesforce that does the everyday CRM essentials really well. It feels sharp, modern and professional, and is a pleasure to use.

It has five sections: the Dashboard (the landing page), Organizations, Contacts, Deals and the Pipeline board. It keeps four kinds of record: organizations, contacts, deals and activities, and each one shows who added it and who last changed it.

Everyone signs in with an email and password and works on the same data. A search field in the top bar finds any organization, contact or deal. A menu under your initials holds the theme (Light, Dark or System) and signing out.

### Users and systems

- A small sales team, each person signing in to the same Accountable on the web every day. Everyone can do everything: there are no roles.
- Supabase: Supabase Auth signs people in, and people are added in Supabase's dashboard. Postgres on Supabase holds the team's data.
- Render hosts the app, on its free plan, as one web service.

### Constraints

- The technology in `docs/TECH_STACK.md`.
- It runs locally with one documented command that works on Mac, Linux and Windows, keeping its data in a local SQLite file. It needs an internet connection to sign in through Supabase. The tests need none, and never touch Supabase.
- Built, it runs on Render with its data in Postgres on Supabase, and runs the same way on this computer.
- The settings (`DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`) live in `.env` locally and in Render's dashboard, never in the code. The browser only ever holds the publishable key.
- Every change is kept: it's still there after a browser refresh, and every time the app starts it shows every change made before.
- One documented command resets the local data to the sample data, to start again from scratch. It can never reset the team's data on Supabase.

## Index

Each requirement has an ID so that tests and `STATUS.md` can refer to it.

| File | Covers | Requirement IDs |
|---|---|---|
| `docs/specs/platform.md` | Running the app locally and on Render, settings, sample data, architecture, databases and migrations, libraries, data model conventions, backend and frontend layout, API conventions | R-RUN, R-DEPLOY, R-SEED |
| `docs/specs/users.md` | Signing in and out, people and their initials, the user menu, who added and last changed each record, the test sign-in | R-AUTH, R-USER, R-WHO |
| `docs/specs/search.md` | The search field in the top bar | R-SRCH |
| `docs/specs/records.md` | Records and fields, forms, tables, record pages, deleting, dialogs | R-REC, R-TBL, R-DEL, R-PAGE |
| `docs/specs/organizations.md` | The organization's data model and API | |
| `docs/specs/contacts.md` | The contact's data model and API | |
| `docs/specs/deals.md` | Stages and probability, the deal's data model and API | R-STG |
| `docs/specs/activities.md` | Activities, follow-ups, timelines and system entries | R-ACT |
| `docs/specs/pipeline.md` | The pipeline board | R-PIPE |
| `docs/specs/dashboard.md` | The dashboard | R-DASH |
| `docs/specs/visual-design.md` | Tokens, colors, type, layout, the top bar, tone, light, dark and system mode | R-THEME |
| `docs/specs/testing.md` | Test principles, commands, setup and the manual acceptance check | |

## Not in the product

Accountable does not have: roles or permissions; a sign-up page, password reset, or signing in with Google or a magic link; a history of every change (only who added a record and who last changed it); seeing other people's changes live, without a refresh; moving data from the local SQLite file to Supabase; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data. The layout targets screens 1280px wide and wider, and must still work at 1024px.

## Open questions

- Roles and permissions, for example who can delete records.
- Whether the dashboard's "today" should follow the team's time zone rather than the server's, which is UTC on Render.
