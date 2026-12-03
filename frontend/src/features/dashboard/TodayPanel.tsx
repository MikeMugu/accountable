import { format } from "date-fns";
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type { FollowUp } from "../../api/types";
import { dueLabel, todayIso } from "../../lib/format";
import { ActivityFormDialog } from "../activities/ActivityForm";
import { useSetDone } from "../activities/api";
import { TypeIcon } from "../activities/icons";

/** Overdue follow-ups, then the next 7 days, each with a checkbox to mark it done (R-DASH-6). */
export function TodayPanel({ overdue, upcoming }: { overdue: FollowUp[]; upcoming: FollowUp[] }) {
  const [logging, setLogging] = useState(false);
  const now = new Date();
  return (
    <aside className="panel today" aria-label="Your follow-ups">
      <div className="d">{format(now, "EEEE, MMM d")}</div>
      <div className="dw">Your follow-ups</div>
      <h3>
        Overdue{" "}
        <span className="n red" data-testid="overdue-count">
          {overdue.length}
        </span>
      </h3>
      {overdue.length ? (
        overdue.map((f) => <Task key={f.id} item={f} over />)
      ) : (
        <p className="none">Nothing overdue.</p>
      )}
      <h3>
        Next 7 days <span className="n grey">{upcoming.length}</span>
      </h3>
      {upcoming.length ? (
        upcoming.map((f) => <Task key={f.id} item={f} />)
      ) : (
        <p className="none">Nothing due this week.</p>
      )}
      <button type="button" className="btn btn-quiet log" onClick={() => setLogging(true)}>
        <Plus size={15} aria-hidden />
        Log activity
      </button>
      <ActivityFormDialog open={logging} onOpenChange={setLogging} />
    </aside>
  );
}

function Task({ item, over = false }: { item: FollowUp; over?: boolean }) {
  const setDone = useSetDone();
  const [checked, setChecked] = useState(false);
  const link = item.deal
    ? { to: `/deals/${item.deal.id}`, name: item.deal.name }
    : item.contact
      ? { to: `/contacts/${item.contact.id}`, name: item.contact.name }
      : null;
  const when = dueLabel(item.follow_up_date, todayIso());
  return (
    <div className={`task${over ? " over" : ""}`} data-testid="follow-up">
      <input
        type="checkbox"
        className="check"
        aria-label={`Mark done: ${item.description}`}
        checked={checked}
        disabled={checked}
        onChange={() => {
          setChecked(true);
          setDone.mutate({ id: item.id, done: true }, { onError: () => setChecked(false) });
        }}
      />
      <div style={{ minWidth: 0 }}>
        <div className="t">{item.description}</div>
        {link ? (
          <Link className="r" to={link.to}>
            <TypeIcon type={item.type} size={12} />
            {link.name}
          </Link>
        ) : null}
      </div>
      <span className="when">{when}</span>
    </div>
  );
}
