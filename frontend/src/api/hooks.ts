/** Query client and the save/delete mutations every feature shares. */
import { QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { del, get, patch, post } from "./client";

export function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      // Refetch whenever a screen is shown, so figures always match the data (R-DASH-9).
      queries: { retry: false, refetchOnWindowFocus: false, staleTime: 0 },
      mutations: { retry: false },
    },
  });
}

/**
 * After any change, refetch what's on screen and mark the rest stale. A change to one record
 * moves figures elsewhere (totals, timelines, the dashboard), so this keeps every view honest.
 */
export function useInvalidateAll() {
  const qc = useQueryClient();
  return (skipPrefix?: string) =>
    qc.invalidateQueries({
      predicate: (q) => {
        const key = String(q.queryKey[0]);
        // Never refetch a record that was just deleted, or an open delete preview: both would 404.
        if (key === "delete-preview") return false;
        return !skipPrefix || (key !== skipPrefix && !key.startsWith(`${skipPrefix}/`));
      },
    });
}

/** Create when there's no id, update when there is. `base` is like "/contacts". */
export function useSaveRecord<TPayload, TResult>(base: string) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: ({ id, payload }: { id?: number; payload: TPayload }) =>
      id ? patch<TResult>(`${base}/${id}`, payload) : post<TResult>(base, payload),
    onSuccess: () => invalidate(),
  });
}

export function useDeleteRecord(base: string) {
  const invalidate = useInvalidateAll();
  return useMutation({
    mutationFn: (id: number) => del(`${base}/${id}`),
    onSuccess: (_data, id) => invalidate(`${base}/${id}`),
  });
}

/** GET a path. The path is the query key, so invalidation and removal can match on it. */
export function useApi<T>(path: string, enabled = true) {
  return useQuery({ queryKey: [path], queryFn: () => get<T>(path), enabled });
}

/** Forget every cached screen, so the next person to sign in sees none of them (R-AUTH-6). */
export function useClearCache() {
  const qc = useQueryClient();
  return () => qc.clear();
}
