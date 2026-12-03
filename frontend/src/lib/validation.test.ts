import { describe, expect, it } from "vitest";

import {
  activitySchema,
  BAD_EMAIL,
  BAD_WHOLE_NUMBER,
  contactSchema,
  dealSchema,
  NEEDS_LINK,
  organizationSchema,
  REQUIRED,
  toActivityPayload,
  toContactPayload,
  toDealPayload,
  toOrganizationPayload,
} from "./validation";

type Parsed = { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } };

function errors(result: Parsed) {
  return Object.fromEntries(
    (result.error?.issues ?? []).map((i) => [String(i.path[0]), i.message]),
  );
}

const deal = {
  name: "Renewal",
  stage: "new",
  value: "48,000",
  probability: "5",
  close_date: "",
  organization_id: "",
  contact_id: "",
};
const contact = {
  name: "Ada",
  email: "",
  phone: "",
  job_title: "",
  status: "lead",
  organization_id: "",
};
const activity = {
  type: "note",
  description: "Hi",
  occurred_at: "2026-11-30T10:00",
  follow_up_date: "",
  contact_id: "1",
  deal_id: "",
};

describe("organizationSchema", () => {
  it("needs a name", () => {
    expect(
      errors(organizationSchema.safeParse({ name: "  ", website: "", industry: "", notes: "" })),
    ).toEqual({
      name: REQUIRED,
    });
    expect(
      organizationSchema.safeParse({ name: "Acme", website: "", industry: "", notes: "" }).success,
    ).toBe(true);
  });
});

describe("contactSchema", () => {
  it("accepts a blank or valid email", () => {
    expect(contactSchema.safeParse(contact).success).toBe(true);
    expect(contactSchema.safeParse({ ...contact, email: "ada@example.com" }).success).toBe(true);
  });

  it("names the name and a bad email", () => {
    expect(errors(contactSchema.safeParse({ ...contact, name: "", email: "ada@example" }))).toEqual(
      {
        name: REQUIRED,
        email: BAD_EMAIL,
      },
    );
  });
});

describe("dealSchema", () => {
  it("accepts a valid deal and turns it into a payload", () => {
    expect(toDealPayload(dealSchema.parse(deal))).toEqual({
      name: "Renewal",
      stage: "new",
      value: 48000,
      probability: 5,
      close_date: null,
      organization_id: null,
      contact_id: null,
    });
  });

  it("checks value and probability", () => {
    expect(errors(dealSchema.safeParse({ ...deal, value: "" }))).toEqual({ value: REQUIRED });
    expect(errors(dealSchema.safeParse({ ...deal, value: "-5" }))).toEqual({
      value: BAD_WHOLE_NUMBER,
    });
    expect(errors(dealSchema.safeParse({ ...deal, value: "10.5" }))).toEqual({
      value: BAD_WHOLE_NUMBER,
    });
    expect(errors(dealSchema.safeParse({ ...deal, probability: "101" }))).toEqual({
      probability: "Must be 100 or less",
    });
    expect(errors(dealSchema.safeParse({ ...deal, name: "" }))).toEqual({ name: REQUIRED });
  });
});

describe("activitySchema", () => {
  it("needs a contact or a deal", () => {
    expect(activitySchema.safeParse(activity).success).toBe(true);
    expect(errors(activitySchema.safeParse({ ...activity, contact_id: "" }))).toEqual({
      contact_id: NEEDS_LINK,
    });
  });

  it("needs a description and a time", () => {
    expect(
      errors(activitySchema.safeParse({ ...activity, description: "", occurred_at: "" })),
    ).toEqual({
      description: REQUIRED,
      occurred_at: REQUIRED,
    });
  });

  it("sends the time as UTC", () => {
    const payload = toActivityPayload(activitySchema.parse(activity));
    expect(payload.occurred_at).toBe(
      new Date("2026-11-30T10:00").toISOString().replace(".000Z", "Z"),
    );
    expect(payload.contact_id).toBe(1);
    expect(payload.deal_id).toBe(null);
  });
});

describe("payloads", () => {
  it("trims organization text and sends blanks as null", () => {
    const parsed = organizationSchema.parse({
      name: "  Acme ",
      website: " acme.com ",
      industry: "   ",
      notes: "",
    });
    expect(toOrganizationPayload(parsed)).toEqual({
      name: "Acme",
      website: "acme.com",
      industry: null,
      notes: null,
    });
  });

  it("sends a contact's blanks as null and its organization as a number", () => {
    expect(toContactPayload(contactSchema.parse(contact))).toEqual({
      name: "Ada",
      email: null,
      phone: null,
      job_title: null,
      status: "lead",
      organization_id: null,
    });
    const linked = contactSchema.parse({
      ...contact,
      email: "ada@acme.com",
      job_title: "CTO",
      organization_id: "4",
    });
    expect(toContactPayload(linked)).toMatchObject({
      email: "ada@acme.com",
      job_title: "CTO",
      organization_id: 4,
    });
  });
});
