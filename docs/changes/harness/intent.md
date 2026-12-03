# Intent: a harness of automated checks

## Problem

Nothing stops code that is badly formatted, too complex, wrongly typed, poorly tested or leaking a secret from being merged. Whether the code meets the standard depends on someone remembering to look.

## Proposed outcome

One command, `npm run check`, runs every check and fails if any of them fails:

- Prettier and ESLint for the frontend, using the recommended TypeScript, React Hooks and accessibility rules
- ruff format and ruff check for the backend
- A cyclomatic complexity of at most 15 per function, through ESLint's `complexity` rule and ruff's `C901`
- tsc for the frontend and ty for the backend
- gitleaks across the repo, allowing the git-ignored `.env`
- `npm test`, with unit test coverage of at least 80%

`npm run check:quick` runs the same checks without the end-to-end tests, and `npm run format` fixes the formatting. AGENTS.md tells coding agents to run `npm run check`.

What the checks find in the existing code is fixed, without weakening any rule. If a rule doesn't suit the project, a person decides first.

## How we'll know it worked

- `npm run check` and `npm run check:quick` pass on this branch, and the full check's output has been shown.
- No disable comments, ignores or lowered thresholds were added to get there.
- The app behaves as before: all end-to-end tests pass.
