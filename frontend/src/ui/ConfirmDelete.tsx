import { useQuery } from "@tanstack/react-query";
import { useState } from "react";

import { ApiError, get } from "../api/client";
import type { DeletePreview } from "../api/types";
import { Dialog } from "./Dialog";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** For example "Delete contact?" */
  title: string;
  name: string;
  /** For example "/contacts/3/delete-preview" */
  previewPath: string;
  /** What happens to the linked records, from the preview counts. */
  describe: (preview: DeletePreview) => string;
  onConfirm: () => Promise<unknown>;
};

/** Asks before deleting and says what happens to the linked records (R-DEL-1). */
export function ConfirmDelete({
  open,
  onOpenChange,
  title,
  name,
  previewPath,
  describe,
  onConfirm,
}: Props) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const preview = useQuery({
    queryKey: ["delete-preview", previewPath],
    queryFn: () => get<DeletePreview>(previewPath),
    enabled: open,
    staleTime: 0,
    gcTime: 0,
  });

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      await onConfirm();
      onOpenChange(false);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Something went wrong. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        setError(null);
        onOpenChange(next);
      }}
      title={title}
      narrow
    >
      <p className="d-desc">
        <strong>{name}</strong> will be deleted.{" "}
        {preview.data
          ? describe(preview.data)
          : preview.isError
            ? ""
            : "Checking linked records..."}
      </p>
      {error ? (
        <p className="d-error" role="alert">
          {error}
        </p>
      ) : null}
      <div className="d-foot">
        <button type="button" className="btn btn-quiet" onClick={() => onOpenChange(false)}>
          Cancel
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={confirm}
          disabled={busy || preview.isLoading}
        >
          Delete
        </button>
      </div>
    </Dialog>
  );
}

export function plural(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}
