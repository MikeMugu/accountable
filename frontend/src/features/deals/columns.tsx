import type { DealRow } from "../../api/types";
import { STAGE_LABELS, STAGES } from "../../lib/stages";
import { Empty, Money } from "../../ui/common";
import { CloseDate, StagePill } from "./StagePill";
import { recordColumnHelper } from "../../ui/tableFeatures";

const col = recordColumnHelper<DealRow>();

export const dealColumns = col.columns([
  col.accessor("name", { header: "Name", cell: (c) => <strong>{c.getValue()}</strong> }),
  col.accessor((r) => r.organization_name ?? "", {
    id: "organization",
    header: "Organization",
    cell: (c) => c.getValue() || <Empty />,
  }),
  col.accessor((r) => r.contact_name ?? "", {
    id: "contact",
    header: "Main contact",
    cell: (c) => c.getValue() || <Empty />,
  }),
  col.accessor((r) => STAGE_LABELS[r.stage], {
    id: "stage",
    header: "Stage",
    sortFn: (a, b) => STAGES.indexOf(a.original.stage) - STAGES.indexOf(b.original.stage),
    cell: (c) => <StagePill stage={c.row.original.stage} />,
  }),
  col.accessor("value", {
    header: "Value",
    enableGlobalFilter: false,
    meta: { numeric: true },
    cell: (c) => <Money value={c.getValue()} />,
  }),
  col.accessor("probability", {
    header: "Probability",
    enableGlobalFilter: false,
    meta: { numeric: true },
    cell: (c) => <span className="num">{c.getValue()}%</span>,
  }),
  col.accessor((r) => r.close_date ?? "", {
    id: "close_date",
    header: "Close date",
    enableGlobalFilter: false,
    cell: (c) => <CloseDate date={c.row.original.close_date} late={c.row.original.is_late} />,
  }),
]);
