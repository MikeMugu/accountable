import type { OrganizationRow } from "../../api/types";
import { Empty, Money } from "../../ui/common";
import { recordColumnHelper } from "../../ui/tableFeatures";

const col = recordColumnHelper<OrganizationRow>();

export const organizationColumns = col.columns([
  col.accessor("name", { header: "Name", cell: (c) => <strong>{c.getValue()}</strong> }),
  col.accessor((r) => r.industry ?? "", {
    id: "industry",
    header: "Industry",
    cell: (c) => c.getValue() || <Empty />,
  }),
  col.accessor((r) => r.website ?? "", {
    id: "website",
    header: "Website",
    cell: (c) =>
      c.getValue() ? (
        <a
          className="link"
          href={c.getValue()}
          target="_blank"
          rel="noreferrer"
          onClick={(e) => e.stopPropagation()}
        >
          {c.getValue().replace(/^https?:\/\//, "")}
        </a>
      ) : (
        <Empty />
      ),
  }),
  col.accessor("contact_count", {
    header: "Contacts",
    enableGlobalFilter: false,
    meta: { numeric: true },
    cell: (c) => <span className="num">{c.getValue()}</span>,
  }),
  col.accessor("open_deal_count", {
    header: "Open deals",
    enableGlobalFilter: false,
    meta: { numeric: true },
    cell: (c) => <span className="num">{c.getValue()}</span>,
  }),
  col.accessor("open_value", {
    header: "Open value",
    enableGlobalFilter: false,
    meta: { numeric: true },
    cell: (c) => <Money value={c.getValue()} />,
  }),
]);
