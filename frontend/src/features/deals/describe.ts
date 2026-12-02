import type { DeletePreview } from "../../api/types";
import { plural } from "../../ui/ConfirmDelete";

export function describeDealDelete(p: DeletePreview): string {
  const activities = p.activities ?? 0;
  const lead = activities ? `${plural(activities, "activity", "activities")} and its` : "Its";
  return `${lead} stage history will be deleted.`;
}
