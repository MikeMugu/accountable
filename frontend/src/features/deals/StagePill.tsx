import { formatDate } from "../../lib/format";
import { type Stage, STAGE_LABELS } from "../../lib/stages";

export function StagePill({ stage }: { stage: Stage }) {
  return <span className={`pill stage-${stage}`}>{STAGE_LABELS[stage]}</span>;
}

export function LateBadge() {
  return <span className="pill late">Late</span>;
}

/** A close date, in Raspberry with a "Late" pill when the deal is late (R-STG-6). */
export function CloseDate({
  date,
  late,
  format = formatDate,
}: {
  date: string | null;
  late: boolean;
  format?: (d: string) => string;
}) {
  if (!date) return <span className="faint">-</span>;
  return (
    <span style={{ display: "inline-flex", gap: 8, alignItems: "center" }}>
      <span className={`num ${late ? "late-text" : ""}`}>{format(date)}</span>
      {late ? <LateBadge /> : null}
    </span>
  );
}
