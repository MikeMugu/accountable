# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Repo state

This is the course repo for Ed Donner's "AI SDLC" course. Accountable (a sales CRM that grows into a Business OS / ERP) is built day by day from the documents in `docs/`. Check `docs/STATUS.md` first: at the start there is no application code yet, only docs and course material.

- `docs/` is the source of truth for the product: `spec.md` (a summary of the whole product as it stands, with an index of the area files in `docs/specs/`), `TECH_STACK.md`, `STATUS.md`. Each change has its `intent.md` and `plan.md` in `docs/changes/<branch name>/`. The brand (fonts, colors, tone) lives in the `brand` skill under `.claude/skills/brand/`.
- `course/` holds the student guides and per-day prompts (`course/instructions/weekNdayM.md`, with simpler variants in `course/cheap_llm_instructions/`). `course/for_agents/` is written for coding agents helping the student.
- `community_contributions/` is student work added by pull request (Markdown only).
- `README.md` is the course's own guide. Leave it as it is.
- Ed's finished builds for each day live on git tags/branches such as `week1day3-end`.

## Planned architecture (from docs/TECH_STACK.md)

- `frontend/`: React + Vite + TypeScript, an npm workspace of the root `package.json`. Gets all data from the backend JSON API.
- `backend/`: Python 3.12 FastAPI, managed with uv (`pyproject.toml` and `uv.lock` at the repo root). Data in a local SQLite file via SQLAlchemy Core, no raw SQL. Seeds sample data when the database is new.
- `e2e/`: Playwright Test against the installed Google Chrome; the tests start the app themselves.
- Tests use their own database and must never touch the dev data.
- Prefer mature libraries (data tables, charts, drag-and-drop) over hand-rolled code.
- Later: Supabase for sign-in and database, deployed to Render.

## Commands

All commands are npm scripts at the repo root so they work on Mac, Linux and Windows:

- `npm run dev`: start backend and frontend together
- `npm test`: run all tests (Vitest, pytest, Playwright); fails if any fails
- `npm run seed`: reset the database to the sample data

Run Python through uv (`uv run pytest backend/...`, `uv add <pkg>`). Once code exists, check `package.json` for the exact script names and how to run a single test.
