/**
 * Form schemas. Form values are the strings the inputs hold; the `to...Payload` functions
 * turn them into the JSON the API expects. Messages match the backend's (R-REC-1 to R-REC-3).
 */
import { z } from "zod";

import { STAGES, STATUSES } from "./stages";

export const REQUIRED = "This field is required";
export const BAD_EMAIL = "Enter a valid email address, like name@company.com";
export const BAD_WHOLE_NUMBER = "Enter a whole number, 0 or more";
export const NEEDS_LINK = "Choose a contact or a deal, or both";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s.]+$/;
const WHOLE_RE = /^\d+$/;

const required = () => z.string().trim().min(1, REQUIRED);
const optional = () => z.string().trim();
const stripCommas = (s: string) => s.replace(/[,\s$]/g, "");

export const organizationSchema = z.object({
  name: required(),
  website: optional(),
  industry: optional(),
  notes: optional(),
});
export type OrganizationForm = z.infer<typeof organizationSchema>;

export const contactSchema = z.object({
  name: required(),
  email: optional().refine((v) => v === "" || EMAIL_RE.test(v), BAD_EMAIL),
  phone: optional(),
  job_title: optional(),
  status: z.enum(STATUSES, { error: REQUIRED }),
  organization_id: z.string(),
});
export type ContactForm = z.infer<typeof contactSchema>;

export const dealSchema = z.object({
  name: required(),
  stage: z.enum(STAGES, { error: REQUIRED }),
  value: required().refine((v) => v === "" || WHOLE_RE.test(stripCommas(v)), BAD_WHOLE_NUMBER),
  probability: required()
    .refine((v) => v === "" || WHOLE_RE.test(v), BAD_WHOLE_NUMBER)
    .refine((v) => !WHOLE_RE.test(v) || Number(v) <= 100, "Must be 100 or less"),
  close_date: z.string(),
  organization_id: z.string(),
  contact_id: z.string(),
});
export type DealForm = z.infer<typeof dealSchema>;

export const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email"], { error: REQUIRED }),
    description: required(),
    occurred_at: required(),
    follow_up_date: z.string(),
    contact_id: z.string(),
    deal_id: z.string(),
  })
  .refine((v) => v.contact_id !== "" || v.deal_id !== "", {
    message: NEEDS_LINK,
    path: ["contact_id"],
  });
export type ActivityForm = z.infer<typeof activitySchema>;

const orNull = (v: string) => (v.trim() === "" ? null : v.trim());
const idOrNull = (v: string) => (v === "" ? null : Number(v));

export function toOrganizationPayload(v: OrganizationForm) {
  return {
    name: v.name.trim(),
    website: orNull(v.website),
    industry: orNull(v.industry),
    notes: orNull(v.notes),
  };
}

export function toContactPayload(v: ContactForm) {
  return {
    name: v.name.trim(),
    email: orNull(v.email),
    phone: orNull(v.phone),
    job_title: orNull(v.job_title),
    status: v.status,
    organization_id: idOrNull(v.organization_id),
  };
}

export function toDealPayload(v: DealForm) {
  return {
    name: v.name.trim(),
    stage: v.stage,
    value: Number(stripCommas(v.value)),
    probability: Number(v.probability),
    close_date: orNull(v.close_date),
    organization_id: idOrNull(v.organization_id),
    contact_id: idOrNull(v.contact_id),
  };
}

/** The datetime-local value is the viewer's local time; the API stores UTC. */
export function toActivityPayload(v: ActivityForm) {
  return {
    type: v.type,
    description: v.description.trim(),
    occurred_at: new Date(v.occurred_at).toISOString().replace(/\.\d{3}Z$/, "Z"),
    follow_up_date: orNull(v.follow_up_date),
    contact_id: idOrNull(v.contact_id),
    deal_id: idOrNull(v.deal_id),
  };
}
