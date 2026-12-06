/** Names for the generated API types (see `npm run gen:api`). */
import type { components } from "./schema";

type S = components["schemas"];

export type OrganizationRow = S["OrganizationRow"];
export type OrganizationDetail = S["OrganizationDetail"];
export type ContactRow = S["ContactRow"];
export type ContactDetail = S["ContactDetail"];
export type DealRow = S["DealRow"];
export type DealDetail = S["DealDetail"];
export type Activity = S["Activity"];
export type TimelineEntry = S["TimelineEntry"];
export type DeletePreview = S["DeletePreview"];
export type Pipeline = S["Pipeline"];
export type PipelineColumn = S["PipelineColumn"];
export type Dashboard = S["Dashboard"];
export type FollowUp = S["FollowUp"];
export type Ref = S["Ref"];
export type Me = S["Me"];
export type AuthConfig = S["AuthConfig"];
export type SearchResults = S["SearchResults"];
