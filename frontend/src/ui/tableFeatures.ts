import {
  columnFilteringFeature,
  createColumnHelper,
  createFilteredRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  metaHelper,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  type RowData,
} from "@tanstack/react-table";

type RecordColumnMeta = {
  /** Right-aligns the column's header and cells. */
  numeric?: boolean;
};

/** What every record table can do: sort by a column and search across text columns (R-TBL-1, R-TBL-2). */
export const recordTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  // The built-ins that automatic sorting picks from, as in v8: text sorts ignoring case.
  sortFns: { alphanumeric: sortFn_alphanumeric, datetime: sortFn_datetime, text: sortFn_text },
  columnMeta: metaHelper<RecordColumnMeta>(),
});

export type RecordTableFeatures = typeof recordTableFeatures;

export function recordColumnHelper<T extends RowData>() {
  return createColumnHelper<RecordTableFeatures, T>();
}

export type RecordColumns<T extends RowData> = ReturnType<
  ReturnType<typeof recordColumnHelper<T>>["columns"]
>;
