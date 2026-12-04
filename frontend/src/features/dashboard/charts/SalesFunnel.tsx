import { shortMoney } from "../../../lib/format";
import { type Stage, STAGE_COLORS, STAGE_LABELS } from "../../../lib/stages";

export type FunnelStage = { stage: Stage; value: number; count: number };

export type FunnelRow = FunnelStage & {
  top: number;
  bottom: number;
  y0: number;
  y1: number;
  /** Share of the previous stage's value, from the second stage on. */
  carried: number | null;
};

export const FUNNEL = {
  width: 460,
  funnelWidth: 270,
  rowHeight: 50,
  gap: 4,
  minWidth: 70,
  taper: 0.72,
};

/**
 * Stacked trapezoids: each segment's top edge is as wide as its value and its bottom edge as
 * wide as the next stage's, so the outline narrows smoothly. The last one tapers to 72%.
 */
export function funnelGeometry(stages: FunnelStage[], g = FUNNEL): FunnelRow[] {
  const max = Math.max(1, ...stages.map((s) => s.value));
  const width = (v: number) => Math.max(g.minWidth, (g.funnelWidth * v) / max);
  return stages.map((s, i) => {
    const top = width(s.value);
    const next = stages[i + 1];
    const y0 = i * (g.rowHeight + g.gap);
    const previous = stages[i - 1];
    return {
      ...s,
      top,
      bottom: next ? width(next.value) : top * g.taper,
      y0,
      y1: y0 + g.rowHeight,
      carried: previous && previous.value > 0 ? Math.round((s.value / previous.value) * 100) : null,
    };
  });
}

/** Value of the deals that reached each open stage, drawn as a funnel (R-DASH-4). */
export function SalesFunnel({ stages }: { stages: FunnelStage[] }) {
  const g = FUNNEL;
  const rows = funnelGeometry(stages, g);
  const cx = g.funnelWidth / 2;
  const height = rows.length * (g.rowHeight + g.gap) - g.gap;
  const labelX = g.funnelWidth + 26;
  return (
    <svg
      viewBox={`0 0 ${g.width} ${height}`}
      width="100%"
      role="img"
      aria-label="Sales funnel"
      style={{ display: "block", overflow: "visible" }}
    >
      {rows.map((r, i) => (
        <g key={r.stage} data-testid={`funnel-${r.stage}`}>
          <title>{`${STAGE_LABELS[r.stage]}: ${shortMoney(r.value)} from ${r.count} deals`}</title>
          <path
            d={`M${cx - r.top / 2},${r.y0} L${cx + r.top / 2},${r.y0} L${cx + r.bottom / 2},${r.y1} L${cx - r.bottom / 2},${r.y1} Z`}
            style={{ fill: STAGE_COLORS[r.stage] }}
          />
          <text
            x={cx}
            y={r.y0 + g.rowHeight / 2 + 5}
            textAnchor="middle"
            style={{
              font: "600 14px var(--font-mono)",
              fill: r.stage === "negotiation" ? "var(--white)" : "var(--midnight)",
            }}
          >
            {shortMoney(r.value)}
          </text>
          <text
            x={labelX}
            y={r.y0 + 21}
            style={{ font: "600 13px var(--font-sans)", fill: "var(--midnight)" }}
          >
            {STAGE_LABELS[r.stage]}
          </text>
          <text
            x={labelX}
            y={r.y0 + 38}
            style={{ font: "12px var(--font-mono)", fill: "var(--ink-muted)" }}
          >
            {r.count} {r.count === 1 ? "deal" : "deals"}
          </text>
          {i > 0 && r.carried !== null ? (
            <>
              <text
                x={g.width}
                y={r.y0 + 21}
                textAnchor="end"
                style={{ font: "600 12px var(--font-mono)", fill: "var(--sea-green-ink)" }}
              >
                {r.carried}%
              </text>
              <text
                x={g.width}
                y={r.y0 + 38}
                textAnchor="end"
                style={{ font: "11px var(--font-sans)", fill: "var(--ink-faint)" }}
              >
                of {STAGE_LABELS[rows[i - 1]!.stage]}
              </text>
            </>
          ) : null}
        </g>
      ))}
    </svg>
  );
}
