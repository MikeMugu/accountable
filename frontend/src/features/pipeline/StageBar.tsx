import { shortMoney } from "../../lib/format";
import { type Stage, STAGE_COLORS, STAGE_LABELS } from "../../lib/stages";

type Segment = { stage: Stage; value: number };

/** One segment per open stage, sized by value, with labels underneath. */
export function StageBar({
  segments,
  height = 14,
  labels = true,
}: {
  segments: Segment[];
  height?: number;
  labels?: boolean;
}) {
  const shown = segments.filter((s) => s.value > 0);
  return (
    <div>
      <div
        className="stack"
        style={{ height, borderRadius: height / 2 }}
        role="img"
        aria-label="Open pipeline by stage"
      >
        {shown.map((s) => (
          <span
            key={s.stage}
            style={{ flex: s.value, background: STAGE_COLORS[s.stage] }}
            title={`${STAGE_LABELS[s.stage]}: ${shortMoney(s.value)}`}
          />
        ))}
      </div>
      {labels ? (
        <div className="seg-labels">
          {shown.map((s) => (
            <div key={s.stage} style={{ flex: s.value }}>
              {STAGE_LABELS[s.stage]} {shortMoney(s.value)}
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
