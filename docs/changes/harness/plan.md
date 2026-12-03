# Plan: a harness of automated checks

## Files that change

| File | Change |
|---|---|
| `package.json` | Scripts `check`, `check:quick`, `format`, `lint:web`, `lint:api`, `typecheck`, `secrets`; `test:api` runs with coverage |
| `frontend/package.json` | Scripts `lint`, `format`; `test` runs with coverage. Dev dependencies ESLint 9 (eslint-plugin-jsx-a11y doesn't support 10 yet), typescript-eslint, eslint-plugin-react-hooks, eslint-plugin-jsx-a11y, Prettier, `@vitest/coverage-v8` |
| `frontend/eslint.config.js`, `.prettierrc.json`, `.prettierignore` | New. Generated API types are left out |
| `frontend/vite.config.ts` | Coverage thresholds of 80% for lines, statements, functions and branches |
| `pyproject.toml`, `uv.lock` | Dev dependencies ruff, ty, pytest-cov. Ruff with `C901` at 15; coverage at least 80% |
| `.gitleaks.toml` | New. Default rules; allows `.env` and installed or generated folders |
| `frontend/src/**` | Lint fixes, the TanStack Table v9 upgrade, and new tests |
| `backend/**` | Type fixes, a shared `insert_row` helper, the seed timestamp fix |
| `AGENTS.md`, `docs/spec.md`, `docs/STATUS.md` | Describe the checks |

## Order of work

1. Install the tools, write the configs and scripts, and run each check to list what it finds.
2. Run the formatters once, so later fixes don't fight over whitespace.
3. Fix the findings in parallel, each agent on its own files: backend types and ruff; frontend lint; and frontend tests in four areas (activities and dashboard; contacts and organizations; deals, UI and lib; pipeline, app shell and API).
4. Ask a person about any rule that can't be met cleanly.
5. Run `npm run check` until it passes.

## Risks

- **A rule can't be met by changing our code.** React's lint rules mark TanStack Table v8's `useReactTable` as incompatible with the React Compiler. Decided with the user: upgrade to TanStack Table v9.
- **The upgrade changes behaviour quietly.** v9 only uses sort functions that are registered, so text sorting turned case-sensitive. Registering the built-ins fixes it, and a test now covers it.
- **Tests written for coverage rather than behaviour.** Each new test checks what a user sees or what is sent to the API, following STANDARDS.md.
- **Slower test runs expose flaky tests.** With coverage on, the seed test failed now and then: the seed's updates stamped `updated_at` from the clock. The seed now sets the timestamps itself.

## Tests

- `npm run check` and `npm run check:quick` pass.
- New: about 160 Vitest tests; `test_r_seed_5_timestamps_follow_the_seed_date_not_the_clock`; case-insensitive sorting in `DataTable.test.tsx`.
- All 42 end-to-end tests pass, so the lint and upgrade fixes didn't change behaviour.
