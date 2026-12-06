# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It is a short summary of the whole product as it stands today, with an index of the area files in `docs/specs/` (such as `deals.md`, `pipeline.md` or `visual-design.md`) that hold the detail: requirements, design and tests. Together they are the authority on what the product does. Then read only the area files the current change touches.

Each change has its own folder, `docs/changes/<branch name>/`, holding:

- `intent.md`: what the change is for and how we'll know it worked
- `plan.md`: how to build it: files, order of work, risks and tests

Read only the folder for the current change, the one named after the current git branch. The other folders are history: don't read them or follow them. Keep the spec up to date in the same change: update every area file the change affects so it describes the product with the change in it, and `docs/spec.md` too if the summary or the index changes (for example a new area file).

Also:

- `docs/mockups/final-dashboard.html` and `final-pipeline.html` (with `.png` screenshots): the target look for the UI
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards every change follows
- `docs/STATUS.md`: what's done so far
- `docs/review.md`: the review policy

Update `docs/STATUS.md` when you finish a piece of work, including fixes made outside the plan, such as a flaky test.

Before you say a change is done, read `git diff main...HEAD` against the plan and the spec (`docs/spec.md` and the area files the change touches). Remove anything neither describes (such as an attribute nothing reads), and record in `docs/STATUS.md` anything built differently from the plan, with the reason.

When the person gives feedback on the look, say in one line what you understood and which token you will change, and confirm the app on screen has picked up the change: check that the dev server reloaded, or take a screenshot, before asking the person to look.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`.

## Tests

`npm test` runs every test, one runner after another: Vitest (frontend unit), pytest (backend unit and API), then Playwright (end to end in Chrome). All three always run, and the command exits non-zero if any of them fails. Run it before saying a piece of work is done.

- `npm run test:web`: Vitest only
- `npm run test:api`: pytest only (`uv run pytest backend/tests/test_crud.py -k name` for one test)
- `npm run test:e2e`: Playwright only (`npx playwright test e2e/pipeline.spec.ts` for one file)

The tests use their own databases and ports (8001, 5174), so they never touch the dev data and can run beside `npm run dev`.

## Checks

`npm run check` must pass before you say a piece of work is done. It runs every check, one after another, and exits non-zero if any fails:

- Prettier and ESLint for the frontend (TypeScript, React Hooks and accessibility rules)
- ruff format and ruff check for the backend
- Cyclomatic complexity of at most 15 per function (ESLint `complexity`, ruff `C901`)
- tsc for the frontend and ty for the backend
- gitleaks over the history of the current commit and the files on disk, printing each finding with the secret redacted (the git-ignored `.env` is allowed)
- `npm test`, with Vitest and pytest each needing at least 80% coverage

`npm run check:quick` runs the same without the end-to-end tests. `npm run format` fixes the formatting. Never weaken a rule to make a check pass: no disable comments, ignores or lowered thresholds. Ask first if a rule doesn't suit the code.

## Hooks

- **Git pre-commit** (lefthook, `lefthook.yml`, installed by `npm install`): formats the staged files, then runs lint, types and gitleaks on the staged changes. No tests, so it stays quick.
- **Claude Code** (`.claude/settings.json`, scripts in `.claude/hooks/`): when a turn ends, `npm run check:quick` runs and any failure comes back to be fixed, once. Any edit to a `.env` file is blocked (`.env.example` is allowed).

## CI

`.github/workflows/ci.yml` runs on every push: gitleaks first, then `npm run check:quick`. It leaves out the end-to-end tests, so run `npm run check` locally before each merge.
