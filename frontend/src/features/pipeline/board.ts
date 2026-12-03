/** Pure board logic: where a drop lands and what the figures become (R-PIPE-5, R-PIPE-6). */
import type { DealRow, Pipeline, PipelineColumn } from "../../api/types";
import { DEFAULT_PROBABILITY, expectedRevenue, isLate, isOpen, type Stage } from "../../lib/stages";

export type Move = { id: number; stage: Stage; position: number };

function withTotals(column: PipelineColumn, deals: DealRow[]): PipelineColumn {
  return {
    ...column,
    deals: deals.map((d, position) => ({ ...d, position })),
    count: deals.length,
    total_value: deals.reduce((sum, d) => sum + d.value, 0),
    expected_revenue: expectedRevenue(deals),
  };
}

/** The board as it will be once the server accepts the move, so the figures change at once. */
export function applyMove(pipeline: Pipeline, move: Move, today: string): Pipeline {
  const deal = pipeline.columns.flatMap((c) => c.deals).find((d) => d.id === move.id);
  if (!deal) return pipeline;
  const changed = deal.stage !== move.stage;
  let closeDate = deal.close_date;
  if (changed && !isOpen(move.stage) && (!closeDate || closeDate > today)) closeDate = today;
  const moved: DealRow = {
    ...deal,
    stage: move.stage,
    probability: changed ? DEFAULT_PROBABILITY[move.stage] : deal.probability,
    close_date: closeDate,
    is_late: isLate(move.stage, closeDate, today),
  };

  const columns = pipeline.columns.map((column) => {
    const deals = column.deals.filter((d) => d.id !== move.id);
    if (column.stage === move.stage) deals.splice(Math.min(move.position, deals.length), 0, moved);
    return withTotals(column, deals);
  });
  const open = columns.filter((c) => isOpen(c.stage)).flatMap((c) => c.deals);
  return {
    ...pipeline,
    columns,
    totals: {
      open_value: open.reduce((sum, d) => sum + d.value, 0),
      expected_revenue: expectedRevenue(open),
      open_count: open.length,
    },
  };
}

export type Layout = Record<Stage, number[]>;

export function layoutOf(pipeline: Pipeline): Layout {
  return Object.fromEntries(
    pipeline.columns.map((c) => [c.stage, c.deals.map((d) => d.id)]),
  ) as Layout;
}

export function columnOf(layout: Layout, id: number): Stage | undefined {
  return (Object.keys(layout) as Stage[]).find((stage) => layout[stage].includes(id));
}
