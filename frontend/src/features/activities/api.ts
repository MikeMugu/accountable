import { useMutation } from "@tanstack/react-query";

import { patch } from "../../api/client";
import { useApi, useDeleteRecord, useInvalidateAll, useSaveRecord } from "../../api/hooks";
import type { Activity, TimelineEntry } from "../../api/types";
import type { toActivityPayload } from "../../lib/validation";

export type TimelineOwner = { kind: "contacts" | "deals"; id: number };

export const useTimeline = (owner: TimelineOwner) =>
  useApi<TimelineEntry[]>(`/${owner.kind}/${owner.id}/timeline`);
export const useSaveActivity = () =>
  useSaveRecord<ReturnType<typeof toActivityPayload>, Activity>("/activities");
export const useDeleteActivity = () => useDeleteRecord("/activities");
export const useActivity = (id: number | null) =>
  useApi<Activity>(`/activities/${id}`, id !== null);

/** Mark a follow-up done, or not done (R-ACT-5). */
export function useSetDone() {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      patch<Activity>(`/activities/${id}`, { done }),
    onSuccess: () => invalidate(),
  });
}
