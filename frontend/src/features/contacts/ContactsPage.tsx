import { Plus } from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router";

import type { ContactRow } from "../../api/types";
import { type ContactStatus, STATUS_LABELS, STATUSES } from "../../lib/stages";
import { Loading, PageHeader } from "../../ui/common";
import { ConfirmDelete, plural } from "../../ui/ConfirmDelete";
import { DataTable } from "../../ui/DataTable";
import { SearchInput } from "../../ui/SearchInput";
import { useToast } from "../../ui/Toast";
import { useContacts, useDeleteContact } from "./api";
import { contactColumns } from "./columns";
import { ContactFormDialog } from "./ContactForm";
import { describeContactDelete } from "./describe";

type Filter = ContactStatus | "all";

/** The status filter, a segmented control beside the search (R-TBL-5). */
export function StatusFilter({
  value,
  onChange,
}: {
  value: Filter;
  onChange: (value: Filter) => void;
}) {
  const options: Filter[] = ["all", ...STATUSES];
  return (
    <div className="seg" role="group" aria-label="Filter by status">
      {options.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {option === "all" ? "All" : STATUS_LABELS[option]}
        </button>
      ))}
    </div>
  );
}

export function filterByStatus<T extends { status: ContactStatus }>(
  rows: T[],
  filter: Filter,
): T[] {
  return filter === "all" ? rows : rows.filter((r) => r.status === filter);
}

export function ContactsPage() {
  const { data, isLoading } = useContacts();
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteContact();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<Filter>("all");
  const [editing, setEditing] = useState<ContactRow | "new" | null>(null);
  const [deleting, setDeleting] = useState<ContactRow | null>(null);
  const rows = useMemo(() => filterByStatus(data ?? [], status), [data, status]);

  return (
    <>
      <PageHeader
        title="Contacts"
        sub={data ? plural(data.length, "contact") : " "}
        actions={
          <>
            <StatusFilter value={status} onChange={setStatus} />
            <SearchInput value={search} onChange={setSearch} label="Search contacts" />
            <button type="button" className="btn btn-primary" onClick={() => setEditing("new")}>
              <Plus size={16} aria-hidden />
              Add contact
            </button>
          </>
        }
      />
      {isLoading || !data ? (
        <Loading />
      ) : (
        <DataTable
          data={rows}
          columns={contactColumns}
          search={search}
          label="Contacts"
          rowName={(r) => r.name}
          onOpen={(r) => navigate(`/contacts/${r.id}`)}
          onEdit={setEditing}
          onDelete={setDeleting}
          initialSort={[{ id: "name", desc: false }]}
          empty={
            data.length === 0
              ? "No contacts yet. Add the people you deal with."
              : `No ${STATUS_LABELS[status as ContactStatus]?.toLowerCase() ?? ""} contacts.`
          }
        />
      )}
      <ContactFormDialog
        open={editing !== null}
        onOpenChange={(open) => !open && setEditing(null)}
        contact={editing === "new" ? null : editing}
      />
      {deleting ? (
        <ConfirmDelete
          open
          onOpenChange={(open) => !open && setDeleting(null)}
          title="Delete contact?"
          name={deleting.name}
          previewPath={`/contacts/${deleting.id}/delete-preview`}
          describe={describeContactDelete}
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast.show("Contact deleted");
          }}
        />
      ) : null}
    </>
  );
}
