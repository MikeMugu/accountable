import { describe, expect, it } from "vitest";

import { describeOrganizationDelete } from "./describe";

describe("describeOrganizationDelete (R-DEL-1)", () => {
  it("counts the contacts and deals that are kept", () => {
    expect(describeOrganizationDelete({ contacts: 2, deals: 3 })).toBe(
      "2 contacts and 3 deals will be kept, with no organization.",
    );
  });

  it("mentions only the linked records there are", () => {
    expect(describeOrganizationDelete({ contacts: 1 })).toBe(
      "1 contact will be kept, with no organization.",
    );
    expect(describeOrganizationDelete({ deals: 1 })).toBe(
      "1 deal will be kept, with no organization.",
    );
  });

  it("says so when nothing is linked", () => {
    expect(describeOrganizationDelete({ contacts: null, deals: null })).toBe(
      "It has no contacts or deals.",
    );
  });
});
