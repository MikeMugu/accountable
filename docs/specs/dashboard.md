# Dashboard

The dashboard, the landing page. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

The dashboard is the landing page at `/`. It covers the last 12 months, including the current month.

- **R-DASH-1** Headline figures:
  - open pipeline value;
  - expected revenue (the sum over open deals of value times probability);
  - revenue won this month;
  - deals won this month;
  - the number of overdue follow-ups.
- **R-DASH-2** A **line chart** of the revenue won each month over the 12 months.
- **R-DASH-3** A **bar chart** of the number of deals won and deals lost each month over the 12 months.
- **R-DASH-4** A **sales funnel** of the total value of the deals that reached each open stage. A deal reached a stage if its furthest stage is that stage or a later one. Won deals count as having reached Negotiation.
- **R-DASH-5** A **pipeline visual**: a donut of the open stages, sized by value. Clicking it goes to the pipeline.
- **R-DASH-6** **Follow-ups**: the overdue follow-ups first, oldest first, then those due today or in the next 7 days. Each one has a checkbox to mark it done and a link to its contact or deal. Overdue ones say how late they are ("6d late"); upcoming ones say "Today", "Tomorrow" or a date ("Dec 4").
- **R-DASH-7** **Recent activity**: the 10 most recent activities and system entries, newest first, each linked to its record.
- **R-DASH-8** A deal is counted in a month by its close date. Revenue won is the sum of the values of the deals won.
- **R-DASH-9** The figures are computed from the data each time the dashboard is shown, so a deal just won or a follow-up just added appears straight away. Every screen refetches its data when it's shown.

## Design

### API

| Method and path | Purpose |
|---|---|
| `GET /dashboard` | Every dashboard figure and series in one response (below) |

`GET /dashboard` returns:

```json
{
  "kpis": {"open_value": 0, "expected_revenue": 0, "won_value_this_month": 0,
           "won_count_this_month": 0, "overdue_follow_ups": 0},
  "months": [{"month": "2025-12", "won_value": 0, "won_count": 0, "lost_count": 0}],
  "funnel": [{"stage": "new", "value": 0, "count": 0}],
  "pipeline": [{"stage": "new", "value": 0, "expected": 0, "count": 0}],
  "follow_ups": {"overdue": [], "upcoming": []},
  "recent": []
}
```

`months` always has 12 entries, oldest first, and months with nothing in them are zero. "Today" is the server's local date, from the `get_today` dependency. The service functions take a `today` argument so the tests can fix the date.

### Screen

**Dashboard** (`docs/mockups/final-dashboard.png`). The title is a greeting for the time of day ("Good morning"), with the subtitle "Sales over the last 12 months, in US dollars." Under it, the page has two columns.

- **Today**, a 360px column on the left that stays in view as the page scrolls:
  - today's date in Instrument Serif, with "Your follow-ups" under it;
  - an Overdue group with a Raspberry count badge, where each item has a light Raspberry tint and says how late it is ("6d late");
  - a Next 7 days group with a grey count badge;
  - a checkbox to mark each follow-up done, and a link to its contact or deal;
  - a "Log activity" button at the foot.
- **The main column**, from top to bottom:
  - **Four headline tiles.**
    - Expected revenue is the featured tile, filled Sea Green with Midnight text.
    - The other three are open pipeline (with the number of late deals), won this month (with the change on last month), and deals won this month (with the number of overdue follow-ups).
    - Each tile has a small icon chip at its top right.
  - **Revenue won and Deals won and lost**, side by side at 1.4 to 1.
    - The line chart has the 12-month total in its header, a Sea Green-ink line with a faint area fill, and a tooltip on the latest month.
    - The bar chart groups won (Sea Green) and lost (Marigold) for each month.
  - **Sales funnel and Open pipeline**, side by side at 1 to 1.
    - The funnel is a true funnel shape: one trapezoid per open stage, stacked and centered, in the stage colors.
      - Each segment's top edge is as wide as its stage's value, and its bottom edge as wide as the next stage's, so the outline narrows smoothly. The last segment tapers to about 70% of its own width.
      - The value is shown inside each segment in mono, white on Cerulean and Midnight on the others.
      - To the right, each row shows the stage name, its number of deals and, from Qualified down, the share of value carried from the stage before in Sea Green ink, for example "83% of Qualified".
      - It's drawn as a small SVG component, because Recharts' own `FunnelChart` can't show the side labels.
    - The open pipeline is a donut of the open stages by value, with the total open value in its center. Its legend lists each stage's count, value and expected revenue. A "Pipeline" link goes to `/pipeline`.
  - **Recent activity**: a list of the latest entries, each with a type icon, a description, the linked record in Cerulean and the relative time.

The overdue count from R-DASH-1 appears as the badge on the Overdue group and in the deals-won tile. The charts use `--quiet` gridlines, mono axis labels in `--ink-faint` and tooltips in `--tooltip` with `--tooltip-ink` text (Midnight with white text in light mode, Sea Mist with Midnight text in dark mode). Text drawn on a panel, such as the donut's center total and the funnel's side labels, uses `--ink`. The line chart's line and dots use `--sea-green-ink`, so they are bright Sea Green in dark mode.

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_dashboard.py` | Every figure against a small hand-built dataset with a fixed `today`: headline figures, 12 months with zero months filled in, the funnel by `furthest_stage`, the pipeline segments, overdue and next-7-day follow-ups with done ones left out, recent activity limited to 10 (R-DASH-1 to R-DASH-9) |

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `features/dashboard/charts/SalesFunnel.test.tsx`: the funnel's segment widths, taper, share labels and an empty funnel (R-DASH-4).

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `dashboard.spec.ts` | The line chart, bar chart, funnel and pipeline visual render; the headline figures match `/api/dashboard`; winning a deal updates "won this month"; a new follow-up appears in the list |
