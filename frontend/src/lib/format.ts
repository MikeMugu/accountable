import { differenceInCalendarDays, format, parseISO } from "date-fns";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

/** Full amount with its currency: $48,000 */
export function money(value: number): string {
  return usd.format(value);
}

function oneDecimal(value: number): string {
  return value.toFixed(1).replace(/\.0$/, "");
}

/** Short amount for cards, charts and headline figures: $950, $9.5k, $48k, $1.2M */
export function shortMoney(value: number): string {
  const sign = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  if (abs < 1000) return `${sign}$${Math.round(abs)}`;
  if (abs < 10_000) return `${sign}$${oneDecimal(abs / 1000)}k`;
  const thousands = Math.round(abs / 1000);
  if (thousands < 1000) return `${sign}$${thousands}k`;
  return `${sign}$${oneDecimal(abs / 1_000_000)}M`;
}

/** 'YYYY-MM-DD' to "Nov 30, 2026" */
export function formatDate(iso: string | null | undefined): string {
  return iso ? format(parseISO(iso), "MMM d, yyyy") : "";
}

/** 'YYYY-MM-DD' to "Nov 30" */
export function shortDate(iso: string | null | undefined): string {
  return iso ? format(parseISO(iso), "MMM d") : "";
}

/** An ISO time to "Nov 30, 2026, 2:15 PM" in the viewer's time zone */
export function formatDateTime(iso: string): string {
  return format(new Date(iso), "MMM d, yyyy, h:mm a");
}

export function todayIso(now: Date = new Date()): string {
  return format(now, "yyyy-MM-dd");
}

/** Whole days from `from` to `to`, both 'YYYY-MM-DD'. */
export function daysBetween(from: string, to: string): number {
  return differenceInCalendarDays(parseISO(to), parseISO(from));
}

/** When a follow-up is due, relative to today: "6d late", "Today", "Tomorrow", "Dec 3" */
export function dueLabel(due: string, today: string): string {
  const diff = daysBetween(today, due);
  if (diff < 0) return `${-diff}d late`;
  if (diff === 0) return "Today";
  if (diff === 1) return "Tomorrow";
  return shortDate(due);
}

/** How long ago something happened: "just now", "5m ago", "3h ago", "2d ago", "Nov 3" */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const seconds = Math.floor((now.getTime() - then.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return format(then, then.getFullYear() === now.getFullYear() ? "MMM d" : "MMM d, yyyy");
}

export function initials(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0]!.toUpperCase())
    .slice(0, 2)
    .join("");
}

/** The time of day for the dashboard greeting. */
export function greeting(now: Date = new Date()): string {
  const hour = now.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}
