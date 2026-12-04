import { format, subMonths } from "date-fns";
import { ArrowUpRight, DollarSign, Kanban, User } from "lucide-react";
import type { ReactNode } from "react";

import type { Dashboard } from "../../api/types";
import { Money } from "../../ui/common";

type Kpis = Dashboard["kpis"];

function Tile({
  label,
  value,
  sub,
  icon,
  feature = false,
  testId,
}: {
  label: string;
  value: ReactNode;
  sub: string;
  icon: ReactNode;
  feature?: boolean;
  testId: string;
}) {
  return (
    <div className={`panel k${feature ? " feature" : ""}`} data-testid={testId}>
      <span className="chip-ic" aria-hidden>
        {icon}
      </span>
      <div className="l">{label}</div>
      <div className="v">{value}</div>
      <div className="s">{sub}</div>
    </div>
  );
}

export function changeOnLastMonth(thisMonth: number, lastMonth: number, now = new Date()): string {
  const name = format(subMonths(now, 1), "MMMM");
  if (lastMonth === 0)
    return thisMonth ? `Nothing won in ${name}` : `Nothing won in ${name} either`;
  const pct = Math.round(((thisMonth - lastMonth) / lastMonth) * 100);
  return `${pct >= 0 ? "+" : ""}${pct}% on ${name}`;
}

/** The headline figures (R-DASH-1). Expected revenue is the featured tile. */
export function KpiTiles({ kpis }: { kpis: Kpis }) {
  return (
    <section className="kstrip" aria-label="Headline figures">
      <Tile
        feature
        testId="kpi-expected"
        label="Expected revenue"
        value={<Money value={kpis.expected_revenue} />}
        sub={`from ${kpis.open_count} open deals`}
        icon={<DollarSign size={17} />}
      />
      <Tile
        testId="kpi-open"
        label="Open pipeline"
        value={<Money value={kpis.open_value} />}
        sub={kpis.late_count ? `${kpis.late_count} deals running late` : "No deals running late"}
        icon={<Kanban size={17} />}
      />
      <Tile
        testId="kpi-won-value"
        label="Won this month"
        value={<Money value={kpis.won_value_this_month} />}
        sub={changeOnLastMonth(kpis.won_value_this_month, kpis.won_value_last_month)}
        icon={<ArrowUpRight size={17} />}
      />
      <Tile
        testId="kpi-won-count"
        label="Deals won this month"
        value={<span className="num">{kpis.won_count_this_month}</span>}
        sub={`${kpis.overdue_follow_ups} follow-ups overdue`}
        icon={<User size={17} />}
      />
    </section>
  );
}
