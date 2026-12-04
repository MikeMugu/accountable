# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- The choice is remembered per browser in localStorage, not in the database, and applied before the first paint so the page doesn't flash light.
- The toggle is a sun/moon icon button in the floating top bar, between the search field and "Add deal", with an accessible label such as "Switch to dark mode".
- Dark mode follows the `brand` skill: a `#04232E` page, black panels and cards, Sea Mist ink. The bright solid fills (the Sea Green expected revenue tile, the solid stage column headers, the funnel and chart colors) stay as they are; only surfaces, text and lines change.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
