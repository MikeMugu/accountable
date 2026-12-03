import { format, parseISO } from "date-fns";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { money, shortMoney } from "../../../lib/format";

type Point = { month: string; won_value: number };

const monthLabel = (m: string) => format(parseISO(`${m}-01`), "MMM");
const monthLong = (m: string) => format(parseISO(`${m}-01`), "MMMM yyyy");
const axis = { fill: "var(--ink-faint)", fontSize: 11, fontFamily: "var(--font-mono)" };

function Tip({ active, payload }: { active?: boolean; payload?: { payload: Point }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0]!.payload;
  return (
    <div className="chart-tip">
      <div className="t-l">{monthLong(p.month)}</div>
      <div className="t-v">{money(p.won_value)}</div>
    </div>
  );
}

/** Revenue won each month over the last 12 months (R-DASH-2). */
export function RevenueLine({ months }: { months: Point[] }) {
  return (
    <div
      role="img"
      aria-label="Revenue won per month"
      data-testid="revenue-chart"
      style={{ height: 230 }}
    >
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={months} margin={{ top: 10, right: 12, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id="revenueFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--sea-green)" stopOpacity={0.22} />
              <stop offset="100%" stopColor="var(--sea-green)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--quiet)" />
          <XAxis
            dataKey="month"
            tickFormatter={monthLabel}
            tick={axis}
            axisLine={false}
            tickLine={false}
            interval={0}
          />
          <YAxis
            tickFormatter={shortMoney}
            tick={axis}
            axisLine={false}
            tickLine={false}
            width={52}
          />
          <Tooltip
            content={<Tip />}
            defaultIndex={months.length - 1}
            cursor={{ stroke: "var(--sea-mist)" }}
          />
          <Area
            type="monotone"
            dataKey="won_value"
            stroke="var(--sea-green-ink)"
            strokeWidth={2.5}
            fill="url(#revenueFill)"
            dot={{ r: 3.5, fill: "var(--white)", stroke: "var(--sea-green-ink)", strokeWidth: 2 }}
            activeDot={{
              r: 5,
              fill: "var(--sea-green-ink)",
              stroke: "var(--white)",
              strokeWidth: 2,
            }}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
