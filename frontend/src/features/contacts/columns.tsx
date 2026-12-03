import type { ContactRow } from "../../api/types";
import { STATUS_LABELS } from "../../lib/stages";
import { Empty } from "../../ui/common";
import { StatusPill } from "./StatusPill";
import { recordColumnHelper } from "../../ui/tableFeatures";

const col = recordColumnHelper<ContactRow>();
const text = (value: string) => value || <Empty />;

export const contactColumns = col.columns([
  col.accessor("name", { header: "Name", cell: (c) => <strong>{c.getValue()}</strong> }),
  col.accessor((r) => r.organization_name ?? "", {
    id: "organization",
    header: "Organization",
    cell: (c) => text(c.getValue()),
  }),
  col.accessor((r) => r.job_title ?? "", {
    id: "job_title",
    header: "Job title",
    cell: (c) => text(c.getValue()),
  }),
  col.accessor((r) => r.email ?? "", {
    id: "email",
    header: "Email",
    cell: (c) => text(c.getValue()),
  }),
  col.accessor((r) => r.phone ?? "", {
    id: "phone",
    header: "Phone",
    cell: (c) => (c.getValue() ? <span className="num">{c.getValue()}</span> : <Empty />),
  }),
  col.accessor((r) => STATUS_LABELS[r.status], {
    id: "status",
    header: "Status",
    sortFn: (a, b) =>
      ["lead", "qualified", "customer"].indexOf(a.original.status) -
      ["lead", "qualified", "customer"].indexOf(b.original.status),
    cell: (c) => <StatusPill status={c.row.original.status} />,
  }),
]);
