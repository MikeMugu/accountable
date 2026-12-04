import { type Row, type RowData, type SortingState, useTable } from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";

import { type RecordColumns, recordTableFeatures, type RecordTableFeatures } from "./tableFeatures";

type Props<T extends RowData> = {
  data: T[];
  columns: RecordColumns<T>;
  /** Matches any searchable text column, ignoring case (R-TBL-1). */
  search: string;
  label: string;
  rowName: (row: T) => string;
  onOpen: (row: T) => void;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  empty: ReactNode;
  initialSort?: SortingState;
};

function matchesText<T extends RowData>(
  row: Row<RecordTableFeatures, T>,
  columnId: string,
  filter: string,
): boolean {
  const value = row.getValue(columnId);
  if (value === null || value === undefined) return false;
  return String(value).toLowerCase().includes(filter.trim().toLowerCase());
}

/** A sortable, searchable table shared by every record type (R-TBL-1 to R-TBL-4). */
export function DataTable<T extends RowData>({
  data,
  columns,
  search,
  label,
  rowName,
  onOpen,
  onEdit,
  onDelete,
  empty,
  initialSort = [],
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const table = useTable({
    features: recordTableFeatures,
    data,
    columns,
    state: { sorting, globalFilter: search },
    onSortingChange: setSorting,
    globalFilterFn: matchesText,
    sortDescFirst: false,
  });
  const rows = table.getRowModel().rows;

  return (
    <div className="panel table-panel">
      <div className="table-scroll">
        <table className="data" aria-label={label}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id}>
                {group.headers.map((header) => {
                  const sorted = header.column.getIsSorted();
                  const numeric = header.column.columnDef.meta?.numeric;
                  return (
                    <th
                      key={header.id}
                      className={numeric ? "num-col" : undefined}
                      aria-sort={
                        sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"
                      }
                    >
                      <button type="button" onClick={header.column.getToggleSortingHandler()}>
                        <table.FlexRender header={header} />
                        {sorted === "asc" ? (
                          <ArrowUp size={13} className="sort-arrow" aria-hidden />
                        ) : null}
                        {sorted === "desc" ? (
                          <ArrowDown size={13} className="sort-arrow" aria-hidden />
                        ) : null}
                      </button>
                    </th>
                  );
                })}
                <th className="actions-col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            ))}
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                tabIndex={0}
                onClick={() => onOpen(row.original)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && e.target === e.currentTarget) onOpen(row.original);
                }}
              >
                {row.getAllCells().map((cell) => (
                  <td
                    key={cell.id}
                    className={cell.column.columnDef.meta?.numeric ? "num-col" : undefined}
                  >
                    <table.FlexRender cell={cell} />
                  </td>
                ))}
                <td className="actions-col">
                  <span className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      aria-label={`Edit ${rowName(row.original)}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onEdit(row.original);
                      }}
                    >
                      <Pencil size={15} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn danger"
                      aria-label={`Delete ${rowName(row.original)}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(row.original);
                      }}
                    >
                      <Trash2 size={15} />
                    </button>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? (
          <div className="empty">{data.length === 0 ? empty : `Nothing matches "${search}".`}</div>
        ) : null}
      </div>
    </div>
  );
}
