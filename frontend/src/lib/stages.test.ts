import { describe, expect, it } from "vitest";

import {
  DEFAULT_PROBABILITY,
  expectedRevenue,
  followUpState,
  isLate,
  isOpen,
  OPEN_STAGES,
  STAGE_COLORS,
  STAGES,
} from "./stages";

describe("stages", () => {
  it("are in order with the cautious default probabilities", () => {
    expect(STAGES).toEqual(["new", "qualified", "proposal", "negotiation", "won", "lost"]);
    expect(STAGES.map((s) => DEFAULT_PROBABILITY[s])).toEqual([5, 10, 25, 60, 80, 20]);
  });

  it("know which are open", () => {
    expect(OPEN_STAGES).toEqual(["new", "qualified", "proposal", "negotiation"]);
    expect(isOpen("won")).toBe(false);
    expect(isOpen("lost")).toBe(false);
    expect(isOpen("negotiation")).toBe(true);
  });

  it("use the brand colors in order", () => {
    expect(OPEN_STAGES.map((s) => STAGE_COLORS[s])).toEqual([
      "var(--sea-green)",
      "var(--marigold)",
      "var(--coral)",
      "var(--cerulean)",
    ]);
    expect(STAGE_COLORS.won).toBe("var(--raspberry)");
  });
});

describe("isLate", () => {
  it("is open with a close date before today", () => {
    expect(isLate("proposal", "2026-11-29", "2026-11-30")).toBe(true);
    expect(isLate("proposal", "2026-11-30", "2026-11-30")).toBe(false);
    expect(isLate("proposal", null, "2026-11-30")).toBe(false);
    expect(isLate("won", "2026-01-01", "2026-11-30")).toBe(false);
    expect(isLate("lost", "2026-01-01", "2026-11-30")).toBe(false);
  });
});

describe("followUpState", () => {
  it("splits overdue and upcoming at the day boundary", () => {
    expect(followUpState("2026-11-29", false, "2026-11-30")).toBe("overdue");
    expect(followUpState("2026-11-30", false, "2026-11-30")).toBe("upcoming");
    expect(followUpState("2026-12-07", false, "2026-11-30")).toBe("upcoming");
    expect(followUpState("2026-12-08", false, "2026-11-30")).toBe("later");
    expect(followUpState("2026-11-01", true, "2026-11-30")).toBe("done");
    expect(followUpState(null, false, "2026-11-30")).toBe(null);
  });
});

describe("expectedRevenue", () => {
  it("sums value times probability", () => {
    expect(
      expectedRevenue([
        { value: 10000, probability: 5 },
        { value: 20000, probability: 50 },
      ]),
    ).toBe(10500);
    expect(expectedRevenue([])).toBe(0);
  });
});
