import {
  type ColumnDef,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  type Row,
  type SortingState,
  useReactTable,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, Pencil, Trash2 } from "lucide-react";
import { type ReactNode, useState } from "react";

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData, TValue> {
    numeric?: boolean;
  }
}

type Props<T> = {
  data: T[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  columns: ColumnDef<T, any>[];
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

function matchesText<T>(row: Row<T>, columnId: string, filter: string): boolean {
  const value = row.getValue(columnId);
  if (value === null || value === undefined) return false;
  return String(value).toLowerCase().includes(filter.trim().toLowerCase());
}

/** A sortable, searchable table shared by every record type (R-TBL-1 to R-TBL-4). */
export function DataTable<T>({ data, columns, search, label, rowName, onOpen, onEdit, onDelete, empty, initialSort = [] }: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>(initialSort);
  const table = useReactTable({
    data,
    columns,
    state: { sorting, globalFilter: search },
    onSortingChange: setSorting,
    globalFilterFn: matchesText,
    getColumnCanGlobalFilter: (column) => column.columnDef.enableGlobalFilter !== false,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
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
                      aria-sort={sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none"}
                    >
                      <button type="button" onClick={header.column.getToggleSortingHandler()}>
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {sorted === "asc" ? <ArrowUp size={13} className="sort-arrow" aria-hidden /> : null}
                        {sorted === "desc" ? <ArrowDown size={13} className="sort-arrow" aria-hidden /> : null}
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
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id} className={cell.column.columnDef.meta?.numeric ? "num-col" : undefined}>
                    {flexRender(cell.column.columnDef.cell, cell.getContext())}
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
