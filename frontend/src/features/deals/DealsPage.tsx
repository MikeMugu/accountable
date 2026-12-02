import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import type { DealRow } from "../../api/types";
import { Loading, PageHeader } from "../../ui/common";
import { ConfirmDelete, plural } from "../../ui/ConfirmDelete";
import { DataTable } from "../../ui/DataTable";
import { SearchInput } from "../../ui/SearchInput";
import { useToast } from "../../ui/Toast";
import { useDeals, useDeleteDeal } from "./api";
import { dealColumns } from "./columns";
import { DealFormDialog } from "./DealForm";
import { describeDealDelete } from "./describe";

export function DealsPage() {
  const { data, isLoading } = useDeals();
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteDeal();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<DealRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<DealRow | null>(null);
  const late = data?.filter((d) => d.is_late).length ?? 0;

  return (
    <>
      <PageHeader
        title="Deals"
        sub={data ? `${plural(data.length, "deal")}${late ? `, ${late} running late` : ""}` : " "}
        actions={
          <>
            <SearchInput value={search} onChange={setSearch} label="Search deals" />
            <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
              <Plus size={16} aria-hidden />
              Add deal
            </button>
          </>
        }
      />
      {isLoading || !data ? (
        <Loading />
      ) : (
        <DataTable
          data={data}
          columns={dealColumns}
          search={search}
          label="Deals"
          rowName={(r) => r.name}
          onOpen={(r) => navigate(`/deals/${r.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          initialSort={[{ id: "close_date", desc: false }]}
          empty="No deals yet. Add one to start your pipeline."
        />
      )}
      <DealFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        deal={editing === "new" ? null : editing}
      />
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete deal?"
          name={deleting.name}
          previewPath={`/deals/${deleting.id}/delete-preview`}
          describe={describeDealDelete}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.show("Deal deleted");
          }}
        />
      ) : null}
    </>
  );
}
