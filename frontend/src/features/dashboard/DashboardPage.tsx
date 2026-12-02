import { ArrowRight } from "lucide-react";
import { Link, useNavigate } from "react-router";

import { greeting, money, shortMoney } from "../../lib/format";
import { Loading, PageHeader } from "../../ui/common";
import { useDashboard } from "./api";
import { PipelineDonut } from "./charts/PipelineDonut";
import { RevenueLine } from "./charts/RevenueLine";
import { SalesFunnel } from "./charts/SalesFunnel";
import { WonLostBars } from "./charts/WonLostBars";
import { KpiTiles } from "./KpiTiles";
import { RecentActivity } from "./RecentActivity";
import { TodayPanel } from "./TodayPanel";
import "./dashboard.css";

/** How sales are going at a glance, computed fresh on every visit (R-DASH-1 to R-DASH-9). */
export function DashboardPage() {
  const { data, isLoading } = useDashboard();
  const navigate = useNavigate();
  if (isLoading || !data) return <Loading what="Loading your dashboard" />;
  const won = data.kpis.won_value_this_month;
  const total = data.months.reduce((sum, m) => sum + m.won_value, 0);

  return (
    <>
      <PageHeader
        title={
          <>
            {greeting()} <em>{won ? `${shortMoney(won)} won this month.` : "Here's your pipeline."}</em>
          </>
        }
        sub="Sales over the last 12 months, in US dollars."
      />
      <div className="cols">
        <TodayPanel overdue={data.follow_ups.overdue} upcoming={data.follow_ups.upcoming} />
        <div className="right-col">
          <KpiTiles kpis={data.kpis} />
          <div className="g2">
            <section className="panel box">
              <div className="bh top">
                <div>
                  <h2>Revenue won</h2>
                  <div className="sub">Per month</div>
                </div>
                <span className="num" style={{ fontWeight: 600 }} title="Total over 12 months">
                  {money(total)}
                </span>
              </div>
              <RevenueLine months={data.months} />
            </section>
            <section className="panel box">
              <div className="bh top">
                <div>
                  <h2>Deals won and lost</h2>
                  <div className="sub">Per month</div>
                </div>
                <div className="legend">
                  <span>
                    <i className="dot" style={{ background: "var(--sea-green)" }} />
                    Won
                  </span>
                  <span>
                    <i className="dot" style={{ background: "var(--marigold)" }} />
                    Lost
                  </span>
                </div>
              </div>
              <WonLostBars months={data.months} />
            </section>
          </div>
          <div className="g2b">
            <section className="panel box">
              <div className="bh top">
                <div>
                  <h2>Sales funnel</h2>
                  <div className="sub">Value of deals that reached each stage</div>
                </div>
              </div>
              <SalesFunnel stages={data.funnel} />
            </section>
            <section className="panel box">
              <div className="bh top">
                <div>
                  <h2>Open pipeline</h2>
                  <div className="sub">By stage, value and expected revenue</div>
                </div>
                <Link className="btn btn-ghost" to="/pipeline">
                  Pipeline <ArrowRight size={14} aria-hidden />
                </Link>
              </div>
              <PipelineDonut stages={data.pipeline} onOpen={() => navigate("/pipeline")} />
            </section>
          </div>
          <RecentActivity entries={data.recent} />
        </div>
      </div>
    </>
  );
}
