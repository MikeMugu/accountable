import { Link } from "react-router";

import type { TimelineEntry } from "../../api/types";
import { formatDateTime, relativeTime } from "../../lib/format";
import { iconClass, TypeIcon } from "../activities/icons";

/** The newest activities and system entries, each linked to its record (R-DASH-7). */
export function RecentActivity({ entries }: { entries: TimelineEntry[] }) {
  return (
    <section className="panel box" aria-label="Recent activity">
      <div className="bh">
        <h2>Recent activity</h2>
      </div>
      {entries.length === 0 ? (
        <p className="muted">Nothing has happened yet. Log an activity from a contact or a deal.</p>
      ) : (
        <div className="feed">
          {entries.map((e) => {
            const record = e.deal
              ? { to: `/deals/${e.deal.id}`, name: e.deal.name }
              : e.contact
                ? { to: `/contacts/${e.contact.id}`, name: e.contact.name }
                : null;
            const who = e.deal && e.contact && e.kind === "activity" ? `${e.contact.name} · ` : "";
            return (
              <div className="it" key={e.key} data-testid="recent-entry">
                <span className={`ic ${iconClass(e.type)}`}>
                  <TypeIcon type={e.type} size={14} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div className="x">{e.text}</div>
                  {record ? (
                    <Link className="rr" to={record.to}>
                      {who}
                      {record.name}
                    </Link>
                  ) : null}
                </div>
                <span className="w" title={formatDateTime(e.occurred_at)}>
                  {relativeTime(e.occurred_at)}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
