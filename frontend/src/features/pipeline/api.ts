import { useMutation, useQueryClient } from "@tanstack/react-query";

import { ApiError, post } from "../../api/client";
import { useApi } from "../../api/hooks";
import type { Pipeline } from "../../api/types";
import { todayIso } from "../../lib/format";
import { useToast } from "../../ui/Toast";
import { applyMove, type Move } from "./board";

const KEY = ["/pipeline"];

export const usePipeline = () => useApi<Pipeline>("/pipeline");

/**
 * Move a card. The cache changes at once, so every figure updates before the server answers;
 * if the server refuses, the card goes back and a message says so (R-PIPE-6).
 */
export function useMoveDeal() {
  const qc = useQueryClient();
  const toast = useToast();
  const mutation = useMutation({
    mutationFn: (move: Move) =>
      post<Pipeline>(`/deals/${move.id}/move`, { stage: move.stage, position: move.position }),
  });

  return (move: Move) => {
    const previous = qc.getQueryData<Pipeline>(KEY);
    if (!previous) return;
    void qc.cancelQueries({ queryKey: KEY });
    qc.setQueryData(KEY, applyMove(previous, move, todayIso()));
    mutation.mutate(move, {
      onSuccess: (pipeline) => qc.setQueryData(KEY, pipeline),
      onError: (error) => {
        qc.setQueryData(KEY, previous);
        const reason = error instanceof ApiError && error.status !== 422 ? ` ${error.message}` : "";
        toast.show(`The deal couldn't be moved, so it's back where it was.${reason}`, "error");
      },
      onSettled: () => qc.invalidateQueries({ predicate: (q) => q.queryKey[0] !== KEY[0] }),
    });
  };
}
