import { formatDate } from "../lib/format";

type Who = {
  created_at: string;
  created_by_name: string;
  updated_at: string;
  updated_by_name: string;
};

/** Who added a record and, if it has changed since, who last changed it (R-WHO-2). */
export function AddedBy({ record }: { record: Who }) {
  return (
    <div className="added-by">
      <div>
        Added by {record.created_by_name} ·{" "}
        <span className="mono">{formatDate(record.created_at)}</span>
      </div>
      {record.updated_at > record.created_at ? (
        <div>
          Last changed by {record.updated_by_name} ·{" "}
          <span className="mono">{formatDate(record.updated_at)}</span>
        </div>
      ) : null}
    </div>
  );
}
