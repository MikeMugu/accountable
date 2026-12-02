# Mockups

Three design directions for the dashboard and pipeline, following `docs/spec.md` and the `brand` skill. Open the HTML files in a browser. The PNG beside each one is a 1440px-wide Playwright screenshot. All three use the same sample data, from `shared.js`, with today fixed as November 30, 2026.

**The target design is `final-dashboard` and `final-pipeline`.** The built app should match them. This is direction C, with B's pipeline board and a funnel-shaped sales funnel, styled by `final.css`. Sections 2.6 and 2.7 of the spec describe it. A, B and C are kept only for reference.

| Direction | Dashboard | Pipeline | Idea |
|---|---|---|---|
| A: Classic | `a-dashboard` | `a-pipeline` | White sidebar, a row of five headline tiles, the 12-column grid from spec 2.7, and six equal columns on the board |
| B: Midnight rail | `b-dashboard` | `b-pipeline` | A dark icon rail, and a Midnight hero panel with the figures and revenue chart. Follow-ups and recent activity sit in a right-hand column. The board has solid stage-colored headers, with Won and Lost grouped as "Closed, last 90 days" |
| C: Workspace | `c-dashboard` | `c-pipeline` | A floating top nav, an Instrument Serif headline, and a "Today" follow-up column. The funnel is drawn as columns and the open pipeline as a donut. Cards show probability as a ring |
