# Pipeline

The pipeline board. Part of the spec. Start at `docs/spec.md`, which summarizes the whole product and lists every area file.

## Requirements

- **R-PIPE-1** The board has six columns, one per stage, in stage order, Won and Lost included. The Won and Lost columns show only the deals that closed in the last 90 days, by close date, and their headers say "Last 90 days". Older closed deals stay in the Deals table.
- **R-PIPE-2** A card shows the deal's name, organization, value, probability and close date. Late deals are marked.
- **R-PIPE-3** Dragging a card to another column changes the deal's stage, which triggers R-STG-1 to R-STG-5 and R-STG-7.
- **R-PIPE-4** A card can be dropped at any place in any column, including higher or lower in its own column. It stays there after a refresh.
- **R-PIPE-5** Each column header shows the number of deals, their total value and their expected revenue, counting only the deals shown in that column. The board header shows the total value and expected revenue of the open deals only.
- **R-PIPE-6** All figures update as soon as a card is dropped, before the server answers. If the server rejects the move, the card goes back and a message says so.
- **R-PIPE-7** Each column has an "Add deal" button that opens the deal form with the stage already set to that column.
- **R-PIPE-8** Clicking a card, as opposed to dragging it, opens the deal's page.
- **R-PIPE-9** Cards can also be moved with the keyboard, using the drag library's keyboard sensor. Space picks up and drops a card, Left and Right move it to the next column, Up and Down move it within its column, and Enter opens the deal.

## Design

- Positions are whole numbers that start at 0 in each column. A move renumbers the source and target columns in the same transaction.
- A move records the person and time on the dragged deal only. The other deals whose positions are renumbered keep their `updated_by` and `updated_at` (R-WHO-4).
- The pipeline move is optimistic: the cache is updated when the card is dropped and rolled back if the server returns an error.

### API

| Method and path | Purpose |
|---|---|
| `POST /deals/{id}/move` | Body `{stage, position}`, returns the updated pipeline |
| `GET /pipeline` | Columns in stage order, each with its deals, `count`, `total_value` and `expected_revenue`, plus board totals for open deals. The Won and Lost columns only include deals closed in the last 90 days |

### Screen

**Pipeline** (`docs/mockups/final-pipeline.png`). Under the title is a summary panel. It shows the open pipeline and expected revenue as large mono figures, next to a stacked bar of the open stages, with each stage's name and value under its segment.

The board has six columns.

- **Open columns:** the four open stages take equal widths.
- **Won and Lost:** these two columns are a little narrower, and sit under a "Closed · last 90 days" label.
- **Narrow screens:** the board scrolls sideways only when the screen is narrower than about 1280px.

Each column header is a solid block of its stage color. It shows the stage name and the number of deals, and below them the total value and the expected revenue in mono.

- New, Qualified and Proposal headers use Midnight text, and Negotiation uses white.
- Won uses a Raspberry tint with Raspberry-ink text, and Lost a quiet grey with muted text, so the closed columns are quieter. In dark mode these come from the dark tint, quiet and `-ink` tokens.

An open card is a white panel showing:

- the deal name and its value, on the first line;
- the organization, in muted text;
- the main contact's initials, the close date and the probability;
- a "Late" pill and Raspberry date when the deal is late;
- a thin probability bar along the bottom.

Cards in Won and Lost are more compact: name, value, organization and close date.

The card being dragged lifts, tilting slightly and casting a stronger shadow. The cards in the target column move apart to show where it will land. "Add deal" is a soft button at the foot of each column.

## Tests

### Backend (pytest, `backend/tests/`)

| File | Covers |
|---|---|
| `test_pipeline.py` | Moves within a column and between columns, with positions renumbered and no gaps or duplicates; a move to a position past the end; column and board totals; open-only board totals; the 90-day window for Won and Lost (R-PIPE-1, R-PIPE-5) |

### Frontend (Vitest, `frontend/src/**/*.test.ts(x)`)

- `features/pipeline/PipelinePage.test.tsx`: the optimistic move updates the column and board totals at once, and rolls back with a message when the API returns an error (R-PIPE-6).

### End to end (Playwright, `e2e/`)

| File | Covers |
|---|---|
| `pipeline.spec.ts` | Drag between columns, which changes the stage, probability and totals at once, and the deals table agrees; drag within a column, and the order holds after a refresh; add a deal from a column; win a deal, which makes the contact a customer, then move it back, which reverts them; a stage-change entry appears in the timeline; Won and Lost show only the last 90 days |
