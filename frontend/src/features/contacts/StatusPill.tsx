import { type ContactStatus, STATUS_LABELS } from "../../lib/stages";

export function StatusPill({ status }: { status: ContactStatus }) {
  return <span className={`pill status-${status}`}>{STATUS_LABELS[status]}</span>;
}
