import { useApi, useDeleteRecord, useSaveRecord } from "../../api/hooks";
import type { DealDetail, DealRow } from "../../api/types";
import type { toDealPayload } from "../../lib/validation";

export const useDeals = () => useApi<DealRow[]>("/deals");
export const useDeal = (id: number) => useApi<DealDetail>(`/deals/${id}`);
export const useSaveDeal = () =>
  useSaveRecord<ReturnType<typeof toDealPayload>, DealDetail>("/deals");
export const useDeleteDeal = () => useDeleteRecord("/deals");
