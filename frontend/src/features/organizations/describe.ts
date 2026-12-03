import type { DeletePreview } from "../../api/types";
import { plural } from "../../ui/ConfirmDelete";

export function describeOrganizationDelete(p: DeletePreview): string {
  const contacts = p.contacts ?? 0;
  const deals = p.deals ?? 0;
  if (!contacts && !deals) return "It has no contacts or deals.";
  const parts = [
    contacts ? plural(contacts, "contact") : null,
    deals ? plural(deals, "deal") : null,
  ].filter(Boolean);
  return `${parts.join(" and ")} will be kept, with no organization.`;
}
