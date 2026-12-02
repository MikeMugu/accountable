import { ArrowRight, FileText, Mail, Phone, User, UserMinus } from "lucide-react";

import type { TimelineEntry } from "../../api/types";

export function TypeIcon({ type, size = 15 }: { type: TimelineEntry["type"]; size?: number }) {
  switch (type) {
    case "call":
      return <Phone size={size} aria-hidden />;
    case "email":
      return <Mail size={size} aria-hidden />;
    case "note":
      return <FileText size={size} aria-hidden />;
    case "stage_changed":
      return <ArrowRight size={size} aria-hidden />;
    case "became_customer":
      return <User size={size} aria-hidden />;
    default:
      return <UserMinus size={size} aria-hidden />;
  }
}

export function iconClass(type: TimelineEntry["type"]): string {
  if (type === "stage_changed") return "system";
  if (type === "became_customer" || type === "customer_reverted") return "customer";
  return "";
}

export const TYPE_LABELS: Record<string, string> = { note: "Note", call: "Call", email: "Email" };
