import { format, parseISO } from "date-fns";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

type Point = { month: string; won_count: number; lost_count: number };

const axis = { fill: "var(--ink-faint)", fontSize: 11, fontFamily: "var(--font-mono)" };

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!.payload;
  return (
    <div className="chart-tip">
      <div className="t-l">{format(parseISO(`${p.month}-01`), "MMMM yyyy")}</div>
      <div className="t-v">
        {p.won_count} won · {p.lost_count} lost
      </div>
    </div>
  );
}

/** Deals won and lost each month over the last 12 months (R-DASH-3). */
export function WonLostBars({ months }: { months: Point[] }) {
  return (
    <div
      role="img"
      aria-label="Deals won and lost per month"
      data-testid="won-lost-chart"
      style={{ height: 230 }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={months}
          margin={{ top: 10, right: 4, bottom: 0, left: -22 }}
          barGap={2}
          barCategoryGap="22%"
        >
          <CartesianGrid vertical={false} stroke="var(--quiet)" />
          <XAxis
            dataKey="month"
            tickFormatter={(m: string) => format(parseISO(`${m}-01`), "MMM")}
            tick={axis}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis allowDecimals={false} tick={axis} axisLine={false} tickLine={false} />
          <Tooltip content={<Tip />} cursor={{ fill: "var(--page)" }} />
          <Bar
            dataKey="won_count"
            name="Won"
            fill="var(--sea-green)"
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
          <Bar
            dataKey="lost_count"
            name="Lost"
            fill="var(--marigold)"
            radius={[3, 3, 0, 0]}
            isAnimationActive={false}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
