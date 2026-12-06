import { CalendarClock, Pencil, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";

import type { TimelineEntry } from "../../api/types";
import { dueLabel, formatDate, formatDateTime, relativeTime, todayIso } from "../../lib/format";
import { followUpState } from "../../lib/stages";
import { EmptyState, Loading } from "../../ui/common";
import { ConfirmDelete } from "../../ui/ConfirmDelete";
import { useToast } from "../../ui/Toast";
import { type ActivityDefaults, ActivityFormDialog } from "./ActivityForm";
import { type TimelineOwner, useDeleteActivity, useSetDone, useTimeline } from "./api";
import { iconClass, TYPE_LABELS, TypeIcon } from "./icons";

type Props = {
  owner: TimelineOwner;
  /** Filled in when logging from this page, such as the deal's main contact (R-ACT-1). */
  defaults: ActivityDefaults;
};

/** Activities and system entries for a contact or deal, newest first (R-ACT-2 to R-ACT-5). */
export function Timeline({ owner, defaults }: Props) {
  const { data, isLoading } = useTimeline(owner);
  const [logging, setLogging] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [deleting, setDeleting] = useState<TimelineEntry | null>(null);
  const remove = useDeleteActivity();
  const toast = useToast();

  return (
    <section className="panel box" aria-label="Timeline">
      <div className="bh">
        <div>
          <h2>Timeline</h2>
          <div className="sub">Activities and changes, newest first</div>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setLogging(true)}>
          <Plus size={15} aria-hidden />
          Log activity
        </button>
      </div>
      {isLoading || !data ? (
        <Loading />
      ) : data.length === 0 ? (
        <EmptyState title="Nothing yet">
          Log a call, an email or a note to start the timeline.
        </EmptyState>
      ) : (
        <ol className="timeline" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {data.map((entry) => (
            <TimelineItem
              key={entry.key}
              entry={entry}
              owner={owner}
              onEdit={() => setEditing(entry.id)}
              onDelete={() => setDeleting(entry)}
            />
          ))}
        </ol>
      )}
      <ActivityFormDialog open={logging} onOpenChange={setLogging} defaults={defaults} />
      <ActivityFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        activityId={editing}
      />
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete activity?"
          name={`${TYPE_LABELS[deleting.type] ?? "Activity"}: ${deleting.text}`}
          previewPath={`/activities/${deleting.id}`}
          describe={() => "It will be removed from every timeline it appears in."}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.show("Activity deleted");
          }}
        />
      ) : null}
    </section>
  );
}

function TimelineItem({
  entry,
  owner,
  onEdit,
  onDelete,
}: {
  entry: TimelineEntry;
  owner: TimelineOwner;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const isActivity = entry.kind === "activity";
  const setDone = useSetDone();
  const today = todayIso();
  const state = followUpState(entry.follow_up_date, !!entry.done, today);
  const label = TYPE_LABELS[entry.type];

  return (
    <li className={`tl-item ${isActivity ? "" : "system"}`} data-testid="timeline-entry">
      <span className={`tl-ic ${iconClass(entry.type)}`}>
        <TypeIcon type={entry.type} />
      </span>
      <div style={{ minWidth: 0 }}>
        <div className="tl-text">
          {label ? <span className="sr-only">{label}: </span> : null}
          {entry.text}
        </div>
        <div className="tl-meta">
          <span className="num" title={formatDateTime(entry.occurred_at)}>
            {relativeTime(entry.occurred_at)}
          </span>
          {entry.created_by_name ? <span>· {entry.created_by_name}</span> : null}
          {entry.contact && owner.kind !== "contacts" ? (
            <Link to={`/contacts/${entry.contact.id}`}>{entry.contact.name}</Link>
          ) : null}
          {entry.deal && owner.kind !== "deals" ? (
            <Link to={`/deals/${entry.deal.id}`}>{entry.deal.name}</Link>
          ) : null}
          {entry.follow_up_date ? (
            <>
              <span className={`chip ${state ?? ""}`}>
                <CalendarClock size={12} aria-hidden />
                {state === "done"
                  ? `Follow-up ${formatDate(entry.follow_up_date)}, done`
                  : state === "overdue"
                    ? `Overdue, ${dueLabel(entry.follow_up_date, today)}`
                    : `Follow up ${formatDate(entry.follow_up_date)}`}
              </span>
              <button
                type="button"
                className="mark-done"
                onClick={() => setDone.mutate({ id: entry.id, done: !entry.done })}
                disabled={setDone.isPending}
              >
                {entry.done ? "Mark not done" : "Mark done"}
              </button>
            </>
          ) : null}
        </div>
      </div>
      {isActivity ? (
        <div className="tl-actions">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Edit activity: ${entry.text}`}
            onClick={onEdit}
          >
            <Pencil size={15} />
          </button>
          <button
            type="button"
            className="icon-btn danger"
            aria-label={`Delete activity: ${entry.text}`}
            onClick={onDelete}
          >
            <Trash2 size={15} />
          </button>
        </div>
      ) : (
        <span />
      )}
    </li>
  );
}
