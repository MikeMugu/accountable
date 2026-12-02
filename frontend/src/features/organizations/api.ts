import { useApi, useDeleteRecord, useSaveRecord } from "../../api/hooks";
import type { OrganizationDetail, OrganizationRow } from "../../api/types";
import type { toOrganizationPayload } from "../../lib/validation";

export const useOrganizations = () => useApi<OrganizationRow[]>("/organizations");
export const useOrganization = (id: number) => useApi<OrganizationDetail>(`/organizations/${id}`);
export const useSaveOrganization = () =>
  useSaveRecord<ReturnType<typeof toOrganizationPayload>, OrganizationDetail>("/organizations");
export const useDeleteOrganization = () => useDeleteRecord("/organizations");
