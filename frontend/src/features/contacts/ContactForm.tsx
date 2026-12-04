import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { ContactRow } from "../../api/types";
import { STATUS_LABELS, STATUSES } from "../../lib/stages";
import { type ContactForm as Values, contactSchema, toContactPayload } from "../../lib/validation";
import { Loading } from "../../ui/common";
import { Dialog } from "../../ui/Dialog";
import { SelectField, TextField } from "../../ui/form/fields";
import { RecordForm } from "../../ui/form/RecordForm";
import { useToast } from "../../ui/Toast";
import { useOrganizations } from "../organizations/api";
import { useSaveContact } from "./api";

type Editable = Pick<
  ContactRow,
  "id" | "name" | "email" | "phone" | "job_title" | "status" | "organization_id"
>;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: Editable | null;
  organizationId?: number | null;
};

export function ContactFormDialog({ open, onOpenChange, contact, organizationId }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "Add contact"}
    >
      <Body contact={contact} organizationId={organizationId} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function Body(props: {
  contact?: Editable | null;
  organizationId?: number | null;
  onDone: () => void;
}) {
  // Wait for the options, so the select can show the saved value.
  const organizations = useOrganizations();
  if (!organizations.data) return <Loading />;
  return <Fields {...props} />;
}

function Fields({
  contact,
  organizationId,
  onDone,
}: {
  contact?: Editable | null;
  organizationId?: number | null;
  onDone: () => void;
}) {
  const save = useSaveContact();
  const toast = useToast();
  const organizations = useOrganizations();
  const form = useForm<Values>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      name: contact?.name ?? "",
      email: contact?.email ?? "",
      phone: contact?.phone ?? "",
      job_title: contact?.job_title ?? "",
      status: contact?.status ?? "lead",
      organization_id: String(contact?.organization_id ?? organizationId ?? ""),
    },
  });
  return (
    <RecordForm
      form={form}
      initialFocus="name"
      onCancel={onDone}
      onSubmit={async (values) => {
        await save.mutateAsync({ id: contact?.id, payload: toContactPayload(values) });
        toast.show(contact ? "Contact saved" : "Contact added");
        onDone();
      }}
    >
      <div className="form-grid">
        <TextField name="name" label="Name" />
        <SelectField name="status" label="Status">
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {STATUS_LABELS[s]}
            </option>
          ))}
        </SelectField>
        <TextField name="email" label="Email" type="email" inputMode="email" optional />
        <TextField name="phone" label="Phone" type="tel" optional />
        <TextField name="job_title" label="Job title" optional />
        <SelectField name="organization_id" label="Organization" optional>
          <option value="">No organization</option>
          {(organizations.data ?? []).map((o) => (
            <option key={o.id} value={String(o.id)}>
              {o.name}
            </option>
          ))}
        </SelectField>
      </div>
    </RecordForm>
  );
}
