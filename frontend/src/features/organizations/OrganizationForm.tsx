import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import type { OrganizationRow } from "../../api/types";
import {
  type OrganizationForm as Values,
  organizationSchema,
  toOrganizationPayload,
} from "../../lib/validation";
import { Dialog } from "../../ui/Dialog";
import { TextAreaField, TextField } from "../../ui/form/fields";
import { RecordForm } from "../../ui/form/RecordForm";
import { useToast } from "../../ui/Toast";
import { useSaveOrganization } from "./api";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: Pick<OrganizationRow, "id" | "name" | "website" | "industry" | "notes"> | null;
};

export function OrganizationFormDialog({ open, onOpenChange, organization }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "Add organization"}
    >
      <Body organization={organization} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function Body({
  organization,
  onDone,
}: {
  organization?: Props["organization"];
  onDone: () => void;
}) {
  const save = useSaveOrganization();
  const toast = useToast();
  const form = useForm<Values>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  return (
    <RecordForm
      form={form}
      initialFocus="name"
      onCancel={onDone}
      onSubmit={async (values) => {
        await save.mutateAsync({ id: organization?.id, payload: toOrganizationPayload(values) });
        toast.show(organization ? "Organization saved" : "Organization added");
        onDone();
      }}
    >
      <div className="form-grid">
        <TextField name="name" label="Name" className="span-2" />
        <TextField name="website" label="Website" optional placeholder="example.com" />
        <TextField name="industry" label="Industry" optional />
        <TextAreaField name="notes" label="Notes" optional className="span-2" />
      </div>
    </RecordForm>
  );
}
