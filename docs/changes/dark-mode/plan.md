# Plan: dark mode

Builds what `intent.md` asks for, as described in `docs/spec.md` (R-THEME-1 to R-THEME-6, sections 2.5, 2.6 and 3). No new dependencies: the sun and moon icons come from lucide-react, which the app already uses, and the mode is plain CSS custom properties plus one attribute on `<html>`.

## Files that change

**New**

| File | What it holds |
|---|---|
| `frontend/src/lib/theme.ts` | `THEME_KEY` (`accountable-theme`), `readTheme()`, `saveTheme(mode)`, `applyTheme(mode)`. Plain functions, no React. Unknown values and storage errors give `light`. |
| `frontend/src/lib/theme.test.ts` | Unit tests for the above, plus a check that `index.html` uses the same key. |
| `frontend/src/ui/ThemeToggle.tsx` | The icon button: moon and "Switch to dark mode" in light mode, sun and "Switch to light mode" in dark mode. Holds the current mode in local state. |
| `frontend/src/ui/ThemeToggle.test.tsx` | Label, icon, click switches and saves. |
| `frontend/src/theme/tokens.test.ts` | Parses `tokens.css` and checks the dark text tokens against `--page` and `--panel` at 4.5:1 or more. |
| `e2e/theme.spec.ts` | The end-to-end proof (see Proof). |
| `docs/changes/dark-mode/dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` | Screenshots at 1440 by 900, for success criterion 3. |

**Changed**

| File | Change |
|---|---|
| `frontend/index.html` | A short inline script in `<head>`, before the module script, that reads `accountable-theme` inside a `try` and sets `data-theme="dark"` on `<html>` (R-THEME-4). |
| `frontend/src/theme/tokens.css` | Add role tokens `--link`, `--focus`, `--tooltip`, `--tooltip-ink`, an ink tint for the active nav item, and `color-scheme: light`, with values equal to what the code uses today. Add the `:root[data-theme="dark"]` block from spec 2.6, including the dark tints, quiet greys, control border and shadows. |
| `frontend/src/theme/global.css` | Text, links, focus rings and lines that use `--midnight`, `--cerulean` or `--white` on a page or panel move to role tokens. Uses on a solid brand fill stay as they are. |
| `frontend/src/features/dashboard/dashboard.css`, `frontend/src/features/pipeline/pipeline.css` | The same split between role tokens and brand fills. |
| `frontend/src/AppShell.tsx` | Add `ThemeToggle` between the search field and "Add deal"; the wordmark uses `--ink`. |
| `frontend/src/AppShell.test.tsx` | The toggle is in the top bar. |
| `frontend/src/features/dashboard/charts/PipelineDonut.tsx` | Center total uses `--ink`, not `--midnight`. |
| `frontend/src/features/dashboard/charts/SalesFunnel.tsx` | Side stage labels use `--ink`. Values inside the segments keep Midnight and white, as they sit on brand fills. |
| `frontend/src/features/dashboard/charts/RevenueLine.tsx` | Dot fill and active-dot ring use `--panel` instead of `--white`, so they don't show as white rings on a black panel. |
| Chart tooltip components (`Tip` in the chart files) | Background and text from `--tooltip` and `--tooltip-ink`. |
| `docs/spec.md` | Make it match what was built, including any dark token value tuned in phase 4. |
| `docs/STATUS.md` | Record the change, the test counts and the manual check. |

`lib/stages.ts` already gives stage colors as `var(--…)` brand fills, which stay the same in both modes, so it doesn't change.

## Order of work

Each phase ends with `npm run check:quick` passing. Phases 1 and 3 must leave light mode pixel-identical.

**Phase 0: baseline for light mode.** Run `npm run seed` and `npm run dev`. With a throwaway script in the scratchpad (not committed), record at 1440 by 900 a screenshot and the computed `color`, `background-color`, `border-color`, `fill`, `stroke` and `box-shadow` of every element on each route, with a form dialog, a delete dialog, a toast and a chart tooltip open. This is what "light mode looks exactly as it does today" is checked against.

**Phase 1: role tokens, no visual change.**
1. Add the new role tokens to `tokens.css` with today's light values.
2. Go through every use of `--midnight`, `--cerulean`, `--white` and `--sea-mist` in the CSS and TSX files listed above. For each one, decide whether it is text or a line on a page or panel (move it to a role token) or text on a solid brand fill (leave it).
3. Rerun the phase 0 script and diff. The diff must be empty.

**Phase 2: dark tokens.**
1. Add the `:root[data-theme="dark"]` block and `color-scheme` to `tokens.css`.
2. Write `theme/tokens.test.ts` and get it passing, adjusting dark values if a pair falls under 4.5:1.

**Phase 3: switching the mode.**
1. `lib/theme.ts` and its tests.
2. The inline script in `index.html`, using the same key, with the key check in `theme.test.ts`.
3. `ui/ThemeToggle.tsx` and its tests, then add it to `AppShell`.
4. Rerun the phase 0 diff in light mode: only the toggle may differ.

**Phase 4: a dark pass over every screen.** With dark mode on, go through the dashboard, pipeline (including a card being dragged and the keyboard focus ring), the three tables (hover row, row actions, status filter), the three record pages and timelines, every form dialog and its errors, the delete dialog, toasts, Radix menus and selects, the search field, empty states and chart tooltips, at 1440px and 1024px. Fix anything that still uses a light-only value through tokens only. Tune tint, quiet and shadow values here.

**Phase 5: proof and docs.**
1. Write `e2e/theme.spec.ts`.
2. Run `npm run check` (all checks and all tests).
3. Take the four screenshots after `npm run seed`, and save them in `docs/changes/dark-mode/`.
4. Rerun the phase 0 light-mode diff once more.
5. Bring `docs/spec.md` in line with the code, then update `docs/STATUS.md`. The person doing the manual check (spec 3.6, including the new step 10) records the result there.

## Risks

- **Light mode changes by accident.** Phase 1 touches many color uses. Mitigation: the phase 0 computed-style and screenshot diff, run after phases 1, 3 and 5. A diff on dates or the greeting is expected only if the day changes between runs, so phases 0 and 1 should happen on the same day, from a fresh seed.
- **Midnight has two jobs.** Today `--midnight` is both body text and text on bright fills. If a body-text use is missed, it is almost invisible on black (1.7:1). If a fill-text use is moved to `--ink` by mistake, it turns Sea Mist on Sea Green in dark mode. Mitigation: classify each use one by one in phase 1, then check every screen in dark mode in phase 4. The contrast unit test can't catch this, because it checks tokens, not components.
- **Flash of light mode on load.** If the inline script is deferred, it becomes a module or it throws, the page paints light first. Mitigation: a plain synchronous script in `<head>`, wrapped in `try`, and an end-to-end test that checks the mode with the app's own code held back (see Proof).
- **The key is written in two places**, in `index.html` and in `lib/theme.ts`. Mitigation: a unit test reads `index.html` and checks that it contains `THEME_KEY`.
- **Things outside the React tree.** Radix dialogs, menus and toasts render in portals under `<body>`. Putting `data-theme` on `<html>` rather than on a wrapper div means they inherit the tokens. Native date pickers, selects and scrollbars follow `color-scheme`.
- **Chart colors set in JavaScript.** Recharts takes colors as props. They are already `var(--…)` strings, which Chrome resolves on SVG attributes and which change with the mode without a re-render. The phase 4 pass checks the tooltips, cursor and dots.
- **Black panels on the teal page, and the Midnight logo square on the black top bar,** both follow the brand but may look weak. Mitigation: the screenshots are reviewed before merge, and any change is a token value, not new rules.
- **Pre-existing light-mode contrast gaps** (Cerulean links, `--ink-faint`, white on Cerulean) stay as they are, because light mode must not change. They are noted for a later change.
- **Checks.** jsx-a11y needs an accessible name on the toggle, which the `aria-label` provides. Coverage stays at 80% or more because each new module has its own tests. The end-to-end fixture fails on console errors, so the toggle and inline script must log nothing.

## Proof

**Unit tests (Vitest)**

- `lib/theme.test.ts`:
  - with nothing stored, the mode is light (R-THEME-1);
  - a stored `dark` reads back as dark; `saveTheme` writes the key and `applyTheme` sets and removes `data-theme` (R-THEME-3);
  - an unknown value, and a `localStorage` that throws on read or write, give light with no error (R-THEME-3);
  - `index.html` contains the same key as `THEME_KEY` (R-THEME-4).
- `ui/ThemeToggle.test.tsx`:
  - in light mode the button is named "Switch to dark mode", and in dark mode "Switch to light mode" (R-THEME-2);
  - clicking it switches `data-theme`, saves the choice and updates the label (R-THEME-2).
- `theme/tokens.test.ts`: in the dark block, `--ink`, `--ink-muted`, `--ink-faint`, `--link` and each `-ink` color are at least 4.5:1 against both `--page` and `--panel` (R-THEME-6).
- `AppShell.test.tsx`: the toggle is in the top bar on every route.

**End-to-end tests (Playwright, `e2e/theme.spec.ts`)**

1. A fresh browser opens the dashboard in light mode: no `data-theme` attribute and the light `--page` background (R-THEME-1).
2. Clicking "Switch to dark mode" turns the page and panels dark at once, with no reload, and the button now reads "Switch to light mode" (R-THEME-2, R-THEME-5).
3. After a reload, the dashboard is still dark. Going to the pipeline, it is dark there too, including its column headers' surroundings and cards (R-THEME-3, R-THEME-5).
4. With dark stored and the app's module script answered with an empty file through `page.route`, the page is still dark. The inline script alone sets the mode before the app runs (R-THEME-4).
5. In dark mode, a form dialog and a delete dialog open on the dark panel color (R-THEME-5).
6. Clicking "Switch to light mode" returns to light, and that is kept after a reload.

The colors are read with `getComputedStyle` and compared with the token values that the page itself reports, not with hard-coded hex.

**Also**

- Every existing Vitest, pytest and Playwright test still passes unchanged. They run in a fresh browser, which means light mode.
- `npm run check` passes (success criterion 1).
- The four screenshots are in `docs/changes/dark-mode/` (success criterion 3).
- The phase 0 light-mode diff shows only the new toggle.
- The manual check in spec 3.6, including step 10, is recorded in `docs/STATUS.md`.
