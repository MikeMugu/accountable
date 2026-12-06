import { describe, expect, it } from "vitest";

import { initials } from "./initials";

describe("initials (R-USER-2)", () => {
  it.each([
    ["Priya Shah", "PS"],
    ["Ana María López", "AL"],
    ["Priya", "P"],
    ["  priya   shah  ", "PS"],
    ["Élodie Durand", "ÉD"],
    ["priya.shah@example.com", "PS"],
    ["priya_shah@example.com", "PS"],
    ["mary-jane.watson@example.com", "MW"],
    ["priya@example.com", "P"],
    ["", ""],
    [null, ""],
    [undefined, ""],
  ])("%s gives %s", (name, expected) => {
    expect(initials(name)).toBe(expected);
  });
});
