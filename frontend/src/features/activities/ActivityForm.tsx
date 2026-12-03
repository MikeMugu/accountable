import { zodResolver } from "@hookform/resolvers/zod";
import { format } from "date-fns";
import { useForm } from "react-hook-form";

import type { Activity } from "../../api/types";
import {
  type ActivityForm as Values,
  activitySchema,
  toActivityPayload,
} from "../../lib/validation";
import { Loading } from "../../ui/common";
import { Dialog } from "../../ui/Dialog";
import { SelectField, TextAreaField, TextField } from "../../ui/form/fields";
import { RecordForm } from "../../ui/form/RecordForm";
import { useToast } from "../../ui/Toast";
import { useContacts } from "../contacts/api";
import { useDeals } from "../deals/api";
import { useActivity, useSaveActivity } from "./api";

/** The contact and deal to fill in when logging from a record page (R-ACT-1). */
export type ActivityDefaults = { contact_id?: number | null; deal_id?: number | null };

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activityId?: number | null;
  defaults?: ActivityDefaults;
};

export function ActivityFormDialog({ open, onOpenChange, activityId = null, defaults }: Props) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={activityId ? "Edit activity" : "Log activity"}
    >
      <Body activityId={activityId} defaults={defaults} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

function Body({
  activityId,
  defaults,
  onDone,
}: {
  activityId: number | null;
  defaults?: ActivityDefaults;
  onDone: () => void;
}) {
  const contacts = useContacts();
  const deals = useDeals();
  const activity = useActivity(activityId);
  if (!contacts.data || !deals.data || (activityId !== null && !activity.data)) return <Loading />;
  return (
    <Fields
      activity={activity.data ?? null}
      defaults={defaults}
      onDone={onDone}
      contacts={contacts.data}
      deals={deals.data}
    />
  );
}

const localNow = () => format(new Date(), "yyyy-MM-dd'T'HH:mm");
const toLocalInput = (iso: string) => format(new Date(iso), "yyyy-MM-dd'T'HH:mm");
const asOption = (id: number | null | undefined) => String(id ?? "");

/** The saved activity's values, or a fresh note for now linked to the given records. */
function initialValues(activity: Activity | null, defaults?: ActivityDefaults): Values {
  if (!activity) {
    return {
      type: "note",
      description: "",
      occurred_at: localNow(),
      follow_up_date: "",
      contact_id: asOption(defaults?.contact_id),
      deal_id: asOption(defaults?.deal_id),
    };
  }
  return {
    type: activity.type,
    description: activity.description,
    occurred_at: toLocalInput(activity.occurred_at),
    follow_up_date: activity.follow_up_date ?? "",
    contact_id: asOption(activity.contact_id),
    deal_id: asOption(activity.deal_id),
  };
}

type Named = { id: number; name: string };

function NamedOptions({ records }: { records: Named[] }) {
  return records.map((r) => (
    <option key={r.id} value={String(r.id)}>
      {r.name}
    </option>
  ));
}

function Fields({
  activity,
  defaults,
  onDone,
  contacts,
  deals,
}: {
  activity: Activity | null;
  defaults?: ActivityDefaults;
  onDone: () => void;
  contacts: Named[];
  deals: Named[];
}) {
  const save = useSaveActivity();
  const toast = useToast();
  const form = useForm<Values>({
    resolver: zodResolver(activitySchema),
    defaultValues: initialValues(activity, defaults),
  });

  return (
    <RecordForm
      form={form}
      submitLabel={activity ? "Save" : "Log activity"}
      onCancel={onDone}
      onSubmit={async (values) => {
        const payload = toActivityPayload(values);
        await save.mutateAsync({ id: activity?.id, payload });
        toast.show(activity ? "Activity saved" : "Activity logged");
        onDone();
      }}
    >
      <div className="form-grid">
        <SelectField name="type" label="Type">
          <option value="note">Note</option>
          <option value="call">Call</option>
          <option value="email">Email</option>
        </SelectField>
        <TextField name="occurred_at" label="When" type="datetime-local" />
        <TextAreaField name="description" label="Description" className="span-2" />
        <SelectField name="contact_id" label="Contact">
          <option value="">No contact</option>
          <NamedOptions records={contacts} />
        </SelectField>
        <SelectField name="deal_id" label="Deal">
          <option value="">No deal</option>
          <NamedOptions records={deals} />
        </SelectField>
        <TextField name="follow_up_date" label="Follow-up date" type="date" optional />
      </div>
    </RecordForm>
  );
}
