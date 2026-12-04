import type { DeletePreview } from "../../api/types";
import { plural } from "../../ui/ConfirmDelete";

export function describeContactDelete(p: DeletePreview): string {
  const parts: string[] = [];
  if (p.deals) parts.push(`${plural(p.deals, "deal")} will be kept, with no main contact.`);
  if (p.activities)
    parts.push(`${plural(p.activities, "activity", "activities")} will be deleted.`);
  return parts.join(" ") || "It has no deals or activities.";
}
