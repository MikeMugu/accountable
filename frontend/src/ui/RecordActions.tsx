import { Pencil, Trash2 } from "lucide-react";

/** The Edit and Delete buttons in a record page's header (R-PAGE-4). */
export function RecordActions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" className="btn btn-quiet" onClick={onEdit}>
        <Pencil size={15} aria-hidden />
        Edit
      </button>
      <button type="button" className="btn btn-quiet" onClick={onDelete}>
        <Trash2 size={15} aria-hidden />
        Delete
      </button>
    </>
  );
}
