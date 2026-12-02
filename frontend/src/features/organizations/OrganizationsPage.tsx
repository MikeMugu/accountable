import { Plus } from "lucide-react";
import { useState } from "react";
import { useNavigate } from "react-router";

import type { OrganizationRow } from "../../api/types";
import { Loading, PageHeader } from "../../ui/common";
import { ConfirmDelete, plural } from "../../ui/ConfirmDelete";
import { DataTable } from "../../ui/DataTable";
import { SearchInput } from "../../ui/SearchInput";
import { useToast } from "../../ui/Toast";
import { useDeleteOrganization, useOrganizations } from "./api";
import { organizationColumns } from "./columns";
import { describeOrganizationDelete } from "./describe";
import { OrganizationFormDialog } from "./OrganizationForm";

export function OrganizationsPage() {
  const { data, isLoading } = useOrganizations();
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteOrganization();
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<OrganizationRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<OrganizationRow | null>(null);

  return (
    <>
      <PageHeader
        title="Organizations"
        sub={data ? plural(data.length, "organization") : " "}
        actions={
          <>
            <SearchInput value={search} onChange={setSearch} label="Search organizations" />
            <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
              <Plus size={16} aria-hidden />
              Add organization
            </button>
          </>
        }
      />
      {isLoading || !data ? (
        <Loading />
      ) : (
        <DataTable
          data={data}
          columns={organizationColumns}
          search={search}
          label="Organizations"
          rowName={(r) => r.name}
          onOpen={(r) => navigate(`/organizations/${r.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          initialSort={[{ id: "name", desc: false }]}
          empty="No organizations yet. Add the companies you work with."
        />
      )}
      <OrganizationFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        organization={editing === "new" ? null : editing}
      />
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete organization?"
          name={deleting.name}
          previewPath={`/organizations/${deleting.id}/delete-preview`}
          describe={describeOrganizationDelete}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.show("Organization deleted");
          }}
        />
      ) : null}
    </>
  );
}
