import { describe, expect, it } from "vitest";

import { describeContactDelete } from "./describe";

describe("describeContactDelete (R-DEL-1)", () => {
  it("says deals are kept and activities go, with counts", () => {
    expect(describeContactDelete({ deals: 3, activities: 1 })).toBe(
      "3 deals will be kept, with no main contact. 1 activity will be deleted.",
    );
  });

  it("mentions only the linked records there are", () => {
    expect(describeContactDelete({ deals: 1, activities: 0 })).toBe(
      "1 deal will be kept, with no main contact.",
    );
    expect(describeContactDelete({ activities: 5 })).toBe("5 activities will be deleted.");
  });

  it("says so when nothing is linked", () => {
    expect(describeContactDelete({})).toBe("It has no deals or activities.");
  });
});
