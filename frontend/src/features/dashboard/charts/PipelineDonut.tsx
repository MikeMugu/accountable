import { Cell, Pie, PieChart } from "recharts";

import { shortMoney } from "../../../lib/format";
import { type Stage, STAGE_COLORS, STAGE_LABELS } from "../../../lib/stages";

type Segment = { stage: Stage; value: number; expected: number; count: number };

/** The open stages by value, with the total in the center and a legend (R-DASH-5). */
export function PipelineDonut({ stages, onOpen }: { stages: Segment[]; onOpen: () => void }) {
  const total = stages.reduce((sum, s) => sum + s.value, 0);
  const shown = stages.filter((s) => s.value > 0);
  return (
    <div className="donut-wrap">
      <button
        type="button"
        className="donut"
        onClick={onOpen}
        aria-label={`Open pipeline ${shortMoney(total)}. Go to the pipeline`}
        data-testid="pipeline-visual"
      >
        <PieChart width={190} height={190}>
          <Pie
            data={shown}
            dataKey="value"
            nameKey="stage"
            innerRadius={52}
            outerRadius={78}
            paddingAngle={2}
            startAngle={90}
            endAngle={-270}
            stroke="none"
            isAnimationActive={false}
          >
            {shown.map((s) => (
              <Cell key={s.stage} fill={STAGE_COLORS[s.stage]} />
            ))}
          </Pie>
          <text
            x={95}
            y={91}
            textAnchor="middle"
            style={{ font: "600 18px var(--font-mono)", fill: "var(--midnight)" }}
          >
            {shortMoney(total)}
          </text>
          <text
            x={95}
            y={109}
            textAnchor="middle"
            style={{ font: "11px var(--font-sans)", fill: "var(--ink-muted)" }}
          >
            open value
          </text>
        </PieChart>
      </button>
      <div className="dl">
        {stages.map((s) => (
          <div key={s.stage} className="row">
            <i className="dot" style={{ background: STAGE_COLORS[s.stage] }} />
            <span className="nm">
              {STAGE_LABELS[s.stage]}{" "}
              <span className="muted num" style={{ fontSize: 12 }}>
                {s.count}
              </span>
            </span>
            <span>
              <div className="vv">{shortMoney(s.value)}</div>
              <div className="ee">exp {shortMoney(s.expected)}</div>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
