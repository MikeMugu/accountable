import { daysBetween } from "./format";

export const STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES: Stage[] = ["new", "qualified", "proposal", "negotiation"];

export const STAGE_LABELS: Record<Stage, string> = {
  new: "New",
  qualified: "Qualified",
  proposal: "Proposal",
  negotiation: "Negotiation",
  won: "Won",
  lost: "Lost",
};

export const DEFAULT_PROBABILITY: Record<Stage, number> = {
  new: 5,
  qualified: 10,
  proposal: 25,
  negotiation: 60,
  won: 80,
  lost: 20,
};

/** Stage colors in the brand's order: Sea Green, Marigold, Coral, Cerulean, then Raspberry; Lost is a neutral. */
export const STAGE_COLORS: Record<Stage, string> = {
  new: "var(--sea-green)",
  qualified: "var(--marigold)",
  proposal: "var(--coral)",
  negotiation: "var(--cerulean)",
  won: "var(--raspberry)",
  lost: "var(--sea-mist)",
};

export const STATUSES = ["lead", "qualified", "customer"] as const;
export type ContactStatus = (typeof STATUSES)[number];
export const STATUS_LABELS: Record<ContactStatus, string> = {
  lead: "Lead",
  qualified: "Qualified",
  customer: "Customer",
};

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

/** Open, with a close date before today. */
export function isLate(stage: Stage, closeDate: string | null | undefined, today: string): boolean {
  return isOpen(stage) && !!closeDate && closeDate < today;
}

export type FollowUpState = "overdue" | "upcoming" | "later" | "done" | null;

/** Overdue before today, upcoming from today to `horizonDays` ahead, otherwise later. */
export function followUpState(
  due: string | null | undefined,
  done: boolean,
  today: string,
  horizonDays = 7,
): FollowUpState {
  if (!due) return null;
  if (done) return "done";
  const diff = daysBetween(today, due);
  if (diff < 0) return "overdue";
  return diff <= horizonDays ? "upcoming" : "later";
}

export function expectedRevenue(deals: { value: number; probability: number }[]): number {
  return Math.round(deals.reduce((sum, d) => sum + d.value * d.probability, 0) / 100);
}
