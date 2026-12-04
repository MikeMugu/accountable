import { describe, expect, it } from "vitest";

import {
  dueLabel,
  formatDate,
  formatDateTime,
  greeting,
  initials,
  money,
  relativeTime,
  shortDate,
  shortMoney,
  todayIso,
} from "./format";

describe("money", () => {
  it("shows the full amount with its currency", () => {
    expect(money(48000)).toBe("$48,000");
    expect(money(0)).toBe("$0");
    expect(money(1234567)).toBe("$1,234,567");
  });

  it("shortens amounts for cards and charts", () => {
    expect(shortMoney(0)).toBe("$0");
    expect(shortMoney(950)).toBe("$950");
    expect(shortMoney(9500)).toBe("$9.5k");
    expect(shortMoney(9000)).toBe("$9k");
    expect(shortMoney(48000)).toBe("$48k");
    expect(shortMoney(48499)).toBe("$48k");
    expect(shortMoney(999_600)).toBe("$1M");
    expect(shortMoney(1_200_000)).toBe("$1.2M");
    expect(shortMoney(1_260_000)).toBe("$1.3M");
  });
});

describe("dates", () => {
  it("formats dates", () => {
    expect(formatDate("2026-11-30")).toBe("Nov 30, 2026");
    expect(shortDate("2026-01-05")).toBe("Jan 5");
    expect(formatDate(null)).toBe("");
  });

  it("labels when a follow-up is due", () => {
    expect(dueLabel("2026-11-24", "2026-11-30")).toBe("6d late");
    expect(dueLabel("2026-11-30", "2026-11-30")).toBe("Today");
    expect(dueLabel("2026-12-01", "2026-11-30")).toBe("Tomorrow");
    expect(dueLabel("2026-12-03", "2026-11-30")).toBe("Dec 3");
    expect(dueLabel("2027-01-01", "2026-12-31")).toBe("Tomorrow");
  });

  it("gives relative times", () => {
    const now = new Date("2026-11-30T12:00:00Z");
    expect(relativeTime("2026-11-30T11:59:30Z", now)).toBe("just now");
    expect(relativeTime("2026-11-30T13:00:00Z", now)).toBe("just now");
    expect(relativeTime("2026-11-30T11:55:00Z", now)).toBe("5m ago");
    expect(relativeTime("2026-11-30T09:00:00Z", now)).toBe("3h ago");
    expect(relativeTime("2026-11-28T12:00:00Z", now)).toBe("2d ago");
    expect(relativeTime("2026-11-03T12:00:00Z", now)).toBe("Nov 3");
    expect(relativeTime("2025-11-03T12:00:00Z", now)).toBe("Nov 3, 2025");
  });

  it("greets for the time of day", () => {
    expect(greeting(new Date(2026, 10, 30, 9))).toBe("Good morning");
    expect(greeting(new Date(2026, 10, 30, 14))).toBe("Good afternoon");
    expect(greeting(new Date(2026, 10, 30, 19))).toBe("Good evening");
  });
});

describe("initials", () => {
  it("takes up to two letters", () => {
    expect(initials("Ada Lovelace")).toBe("AL");
    expect(initials("Liam O'Connor Smith")).toBe("LO");
    expect(initials("plato")).toBe("P");
    expect(initials(null)).toBe("");
  });
});

describe("times", () => {
  it("formats a time in the viewer's time zone and gives today's date", () => {
    expect(formatDateTime(new Date(2026, 10, 30, 14, 15).toISOString())).toBe(
      "Nov 30, 2026, 2:15 PM",
    );
    expect(todayIso(new Date(2026, 0, 5, 23, 59))).toBe("2026-01-05");
    expect(todayIso()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});
