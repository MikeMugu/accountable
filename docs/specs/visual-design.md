# Visual design and light and dark mode

The look of every screen, its tokens, and the light and dark modes, including the System choice. Each screen's own layout is in its area file. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

### Light and dark mode

- **R-THEME-1** The app has a light mode and a dark mode, and three theme choices: Light, Dark and System. Light is the default.
- **R-THEME-2** The theme is chosen in the user menu under your initials (R-USER-4), as three radio items: Light, Dark and System, with the current choice ticked. Picking one changes every part of the page straight away, with no reload. There is no other theme control.
- **R-THEME-3** The choice is kept in the browser's `localStorage`, under the key `accountable-theme`, with the value `light`, `dark` or `system`. It survives a reload, a restart of the app and signing out, and belongs to the browser, not to the person. A missing or unknown value, or a browser that blocks storage, gives Light.
- **R-THEME-4** The saved mode is applied before the page first paints, so a dark-mode user never sees a flash of light mode. That includes System on a device set to dark, and the sign-in screen.
- **R-THEME-5** Every section, dialog, menu, toast, form field, chart, empty state and the sign-in screen follows the mode. Light mode looks exactly as it did before dark mode existed, apart from the top bar's initials button in place of the old dark mode button.
- **R-THEME-6** In dark mode, all text meets a contrast of at least 4.5:1 against the surface it sits on, as in Contrast below.
- **R-THEME-7** System follows the device's light or dark setting (`prefers-color-scheme`). If the device's setting changes while the app is open, the app follows it straight away.

## Design

The look follows the `brand` skill, which takes priority over any general design guidance. It is designed for a laptop or desktop screen, in a light mode (the default) and a dark mode. Every color is a token defined once in `theme/tokens.css`, for both modes. Nothing else in the code uses a raw color value or a mode-specific override.

### Tokens

There are two kinds of token:

- **Brand colors** (`--sea-green`, `--marigold`, `--coral`, `--cerulean`, `--raspberry`, `--midnight`, `--sea-mist`, `--white`) are the same in both modes. They are used for fills, such as stage colors, the primary button, the featured tile and chart series, and for text on those fills.
- **Role tokens** (`--page`, `--panel`, `--ink`, `--ink-muted`, `--ink-faint`, `--link`, `--focus`, `--hairline`, `--divider`, the `-ink` text colors, the tints, the tooltip, backdrop and shadows) describe what a color is for. Dark mode redefines only these. Text and lines on a page or panel always use a role token, never `--midnight` or `--cerulean` directly, so they switch with the mode.

Light mode, in `:root`:

```css
:root {
  --font-sans: "Instrument Sans", system-ui, sans-serif;     /* headings and body */
  --font-serif: "Instrument Serif", Georgia, serif;          /* accents only */
  --font-mono: "JetBrains Mono", ui-monospace, monospace;    /* numbers, money, dates */

  --sea-green: #06D6A0;  --marigold: #FFC145;  --coral: #F78C6B;
  --cerulean: #118AB2;   --raspberry: #EF476F;
  --midnight: #073B4C;   --sea-mist: #CDD8DB;

  /* darker text-safe versions for small text on white (contrast 4.5:1 or more) */
  --sea-green-ink: #047A5C;  --marigold-ink: #8A5A00;  --coral-ink: #A8441F;
  --cerulean-ink: var(--cerulean);  --raspberry-ink: #C2254D;

  --page: #F0F4F5;  --panel: #FFFFFF;
  --ink: var(--midnight);  --ink-muted: #4A6B76;  --ink-faint: #7C959D;
  --link: var(--cerulean);  --focus: var(--cerulean);  --hairline: #E1E8EA;
  --divider: var(--sea-mist);
  --tooltip: var(--midnight);  --tooltip-ink: var(--white);  --tooltip-muted: var(--sea-mist);
  --backdrop: rgba(7, 59, 76, .4);

  --radius-panel: 14px;  --radius-control: 8px;  --radius-pill: 999px;
  --shadow-panel: 0 1px 2px rgba(7, 59, 76, .06), 0 4px 16px rgba(7, 59, 76, .05);
  color-scheme: light;
}
```

Light mode keeps the exact values it had before dark mode, so it looks the same. `tokens.css` also holds the tints, quiet greys, control border and lift and dialog shadows; each of those is a role token too.

Dark mode, in `:root[data-theme="dark"]`, following the brand's dark surfaces (a `#04232E` page, black panels and cards, Sea Mist ink) and lightening the text colors for dark backgrounds:

```css
:root[data-theme="dark"] {
  --page: #04232E;  --panel: #000000;
  --ink: var(--sea-mist);  --ink-muted: #8FA6AD;  --ink-faint: #7D969E;
  --link: #4FB3D9;  --focus: #4FB3D9;  --hairline: #17343E;
  --divider: #2A4A55;

  /* on dark surfaces the brand colors themselves are text-safe */
  --sea-green-ink: var(--sea-green);  --marigold-ink: var(--marigold);
  --coral-ink: var(--coral);  --cerulean-ink: #4FB3D9;  --raspberry-ink: #F57A97;

  --tooltip: var(--sea-mist);  --tooltip-ink: var(--midnight);  --tooltip-muted: #3D5D68;
  --backdrop: rgba(0, 0, 0, .6);
  --shadow-panel: 0 1px 2px rgba(0, 0, 0, .4), 0 4px 16px rgba(0, 0, 0, .35);
  /* a hairline ring, so a black dialog or lifted card stays distinct over a black panel */
  --shadow-lift: 0 0 0 1px #24434E, 0 10px 30px rgba(0, 0, 0, .55), 0 2px 6px rgba(0, 0, 0, .4);
  --shadow-dialog: 0 0 0 1px #24434E, 0 24px 60px rgba(0, 0, 0, .6);
  color-scheme: dark;
}
```

The tints, quiet greys and control border get dark values in the same block: tints become a little stronger so pills stay readable on black, the "ink tint" behind the active nav item becomes a Sea Mist tint, and the quiet greys become dark teal. `--midnight-tint` is a brand tint for use on a brand fill (the icon chip on the Sea Green tile), so it does not change. Toasts use the tooltip colors, so they show as a light chip in dark mode; an error toast stays Raspberry with white text. `color-scheme` makes the browser's own parts, such as scrollbars, date pickers and select menus, follow the mode.

### Contrast

- In both modes, small text on `--page` or `--panel` uses `--ink`, `--ink-muted`, `--ink-faint`, `--link` or an `-ink` color.
- In dark mode, every one of those meets 4.5:1 or more against both `--page` and `--panel` (R-THEME-6). For example, `--ink-muted` is 6.4:1 on the page and 8.2:1 on a panel, and `--link` is 6.8:1 and 8.8:1.
- Text on a solid brand fill (Midnight on Sea Green, Marigold or Coral; white on Cerulean and Raspberry) is the same in both modes, because the fill doesn't change.

### Color roles

- **Primary actions**, such as Save, Add or Log activity: a Sea Green fill with Midnight text.
- **Links and information**: Cerulean, through `--link` (a lighter Cerulean in dark mode). Focus rings use `--focus`.
- **Highlight or alert**: Raspberry with white text, for late deals, overdue follow-ups, delete buttons, error messages and the Won stage. An alert always comes with words ("Late", "Overdue"), so it doesn't depend on color alone.
- **Stage colors**, in the brand's order for things side by side: New is Sea Green, Qualified is Marigold, Proposal is Coral, Negotiation is Cerulean and Won is Raspberry, the fifth color, used here as a highlight. Lost is Sea Mist, a neutral that reads as closed. The colors are used for the column header dots, the stage pills, and the funnel and pipeline segments, which show the four open stages in the order Sea Green, Marigold, Coral, Cerulean. A won deal is never late, so the Won color and the "Late" pill never appear on the same card.
- **Contact status**, three side by side in the brand's order: a lead is Sea Green, qualified is Marigold and a customer is Coral.
- **Pills**: a 15% tint of the color as the background and the `-ink` version, or Midnight, as the text.
- **Chart series**, in order: Sea Green, Marigold, Coral, Cerulean, Raspberry, as the brand sets out. Revenue won is Sea Green. On the won and lost bar chart, won is Sea Green and lost is Marigold.
- **Dark mode** keeps every solid fill as it is: the primary button, the Sea Green expected revenue tile, the solid stage column headers, the funnel segments, the donut and the chart series. Only surfaces, text, lines, tints and shadows change.
- **Charts** take every color as a `var(--token)` value, never a hex string in code, so they switch with the mode like everything else.

### Surfaces and layout

- The page background is `--page`. Content sits on panels (`--panel`: white in light mode, black in dark mode) with rounded corners, a soft shadow and no outline. Wherever this spec says "white panel", dark mode uses the black panel.
- Panels never have a border on one side only, and there is no rule across the top of the page.
- Gradients are rare: at most a faint one in the dashboard's line chart area fill.
- **The target design is in `docs/mockups/final-dashboard.html` and `final-pipeline.html`, with a screenshot (`.png`) beside each.** The dashboard and pipeline match them in layout, components, colors, type and spacing. Other screens (tables, record pages and dialogs) use the same top bar, page title, panels and type. Where this text and the mockups differ, the mockups win on looks and this spec wins on behavior. The design is mockup C (Workspace), with the sales funnel and pipeline board from mockup B, and the funnel drawn as a funnel shape. Mockups A, B and C are kept only for reference. The mockups are light mode. Dark mode has the same layout, components, type and spacing, with the dark tokens. The mockups don't show the search dropdown, the initials button, the user menu or the sign-in screen; those follow this spec, `search.md` and `users.md`, with the same panels, type and tokens.
- Navigation is a floating top bar: a white panel, 16px from the top and sides of the window, with rounded corners. It has the Accountable logo (a Midnight square with a Sea Green chevron, plus the wordmark in Instrument Sans bold, in `--ink`), a thin divider, the five nav items with outline icons (Dashboard, Pipeline, Deals, Contacts, Organizations), the search field (`search.md`), the "Add deal" button and, at the right end, the initials button that opens the user menu (`users.md`). The active nav item has a light ink tint, `--ink` text in semibold and a Sea Green-ink icon. The search field has a soft grey fill and shows a Ctrl K hint (Cmd K on a Mac). The top bar fits on one line at 1024px.
- The content is at most 1440px wide, with 24px side padding.
- Each page opens with a title in Instrument Sans, semibold, at 28px. The dashboard's title is the greeting. The page subtitle sits under the title in `--ink-muted`, and the page's actions sit on the right.
- Spacing uses a 4px scale. Body text is 14px and table text is 14px with 44px rows.

### Type

- Instrument Sans is used everywhere by default, headings included.
- Instrument Serif is used only as an accent, for example the date on the dashboard's follow-ups panel, empty states and dialog titles.
- JetBrains Mono, with tabular figures, is used for every amount, percentage, count and date in tables, cards and charts, so the digits line up.

### Money

- Amounts always show their currency: `$48,000` in tables, forms and the dashboard's headline tiles, with a "USD" label on value fields and headline figures.
- On pipeline cards and chart axes, amounts are shortened to `$48k` or `$1.2M`, and the full amount shows in a tooltip.

### Tone

- Labels are short and in plain business English, with no jargon and no exclamation marks. Examples: "Add deal", "Log activity", "Mark done", "Delete contact?".
- Empty states say what to do next, for example "No deals yet. Add one to start your pipeline."

### How the mode is applied

- **The mode** is the `data-theme` attribute on `<html>`: absent for light, `dark` for dark. It always holds the mode in use, never `system`: for System it is worked out from `prefers-color-scheme`.
- A short inline script in `frontend/index.html` reads `localStorage`, works out the mode, System included, and sets the attribute before the app loads (R-THEME-4).
- After that, `lib/theme.ts` is the only code that reads or writes the attribute and the stored choice. While the choice is System, it listens for changes to `prefers-color-scheme` and updates the attribute (R-THEME-7), and it stops listening when another choice is made. `UserMenu` uses it.
- No React context is needed, because everything that changes with the mode does so through CSS tokens.

## Tests

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `lib/theme.test.ts`: Light is the default; a stored `dark` or `system` is read back; a missing, unknown or unreadable value gives Light; saving writes the key and sets or removes `data-theme`; System sets the mode from `prefers-color-scheme` and follows a change to it, and stops following once Light or Dark is picked (R-THEME-1, R-THEME-3, R-THEME-7).
- `features/auth/UserMenu.test.tsx`: the current choice is ticked, and picking each of the three applies and saves it (R-THEME-2).
- `theme/tokens.test.ts`: reads `tokens.css` and checks that, in dark mode, each text token is at least 4.5:1 against `--page` and `--panel`, and the chart tooltip text is 4.5:1 on the tooltip in both modes (R-THEME-6).

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `theme.spec.ts` | A fresh browser opens in light mode; Dark in the user menu changes the page and panel colors on the dashboard and the pipeline at once; the mode is kept after a reload, on another page and on the sign-in screen after signing out; with the app's own code held back, index.html alone applies a saved dark mode, and a saved System on an emulated dark device; form and delete dialogs open on the dark panel; with System picked, switching the emulated device between light and dark switches the app; Light switches back and is kept too (R-THEME-1 to R-THEME-5, R-THEME-7) |
