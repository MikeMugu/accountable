# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands today: requirements, design and tests. It is the authority on what the product does.

Each change has its own folder, `docs/changes/<branch name>/`, holding:

- `intent.md`: what the change is for and how we'll know it worked
- `plan.md`: how to build it: files, order of work, risks and tests

Read only the folder for the current change, the one named after the current git branch. The other folders are history: don't read them or follow them. When a change is done, update `docs/spec.md` so it describes the product with the change in it.

Also:

- `docs/mockups/final-dashboard.html` and `final-pipeline.html` (with `.png` screenshots): the target look for the UI
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards every change follows
- `docs/STATUS.md`: what's done so far
- `docs/review.md`: the review policy

Update `docs/STATUS.md` when you finish a piece of work

## Tests

`npm test` runs every test, one runner after another: Vitest (frontend unit), pytest (backend unit and API), then Playwright (end to end in Chrome). All three always run, and the command exits non-zero if any of them fails. Run it before saying a piece of work is done.

- `npm run test:web`: Vitest only
- `npm run test:api`: pytest only (`uv run pytest backend/tests/test_crud.py -k name` for one test)
- `npm run test:e2e`: Playwright only (`npx playwright test e2e/pipeline.spec.ts` for one file)

The tests use their own databases and ports (8001, 5174), so they never touch the dev data and can run beside `npm run dev`.
