import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useFormContext, useWatch } from "react-hook-form";

import type { ContactRow, DealRow, OrganizationRow } from "../../api/types";
import { DEFAULT_PROBABILITY, type Stage, STAGE_LABELS, STAGES } from "../../lib/stages";
import { type DealForm as Values, dealSchema, toDealPayload } from "../../lib/validation";
import { Loading } from "../../ui/common";
import { Dialog } from "../../ui/Dialog";
import { SelectField, TextField } from "../../ui/form/fields";
import { RecordForm } from "../../ui/form/RecordForm";
import { useToast } from "../../ui/Toast";
import { useContacts } from "../contacts/api";
import { useOrganizations } from "../organizations/api";
import { useSaveDeal } from "./api";

type Editable = Pick<
  DealRow,
  | "id"
  | "name"
  | "stage"
  | "value"
  | "probability"
  | "close_date"
  | "organization_id"
  | "contact_id"
>;

/** Starting values for a new deal, such as the column's stage on the pipeline (R-REC-5). */
export type DealDefaults = {
  stage?: Stage;
  organization_id?: number | null;
  contact_id?: number | null;
};

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Editable | null;
  defaults?: DealDefaults;
};

export function DealFormDialog({ open, onOpenChange, deal, defaults }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title={deal ? "Edit deal" : "Add deal"}>
      <Body deal={deal} defaults={defaults} onDone={() => onOpenChange(false)} />
    </Dialog>
  );
}

type BodyProps = { deal?: Editable | null; defaults?: DealDefaults; onDone: () => void };

function Body(props: BodyProps) {
  // Wait for the options, so the selects can show the saved values.
  const organizations = useOrganizations();
  const contacts = useContacts();
  if (!organizations.data || !contacts.data) return <Loading />;
  return <DealFields {...props} organizations={organizations.data} contacts={contacts.data} />;
}

/** Contacts at the deal's organization first, then everyone else (R-REC-6). */
export function groupContacts(contacts: ContactRow[], organizationId: string) {
  if (!organizationId) return { atOrganization: [], others: contacts };
  return {
    atOrganization: contacts.filter((c) => String(c.organization_id) === organizationId),
    others: contacts.filter((c) => String(c.organization_id) !== organizationId),
  };
}

const asOption = (id: number | null | undefined) => String(id ?? "");

/** The saved deal's values, or a new deal with the given defaults and its stage's usual probability. */
function initialValues(deal: Editable | null | undefined, defaults?: DealDefaults): Values {
  if (!deal) {
    const stage = defaults?.stage ?? "new";
    return {
      name: "",
      stage,
      value: "",
      probability: String(DEFAULT_PROBABILITY[stage]),
      close_date: "",
      organization_id: asOption(defaults?.organization_id),
      contact_id: asOption(defaults?.contact_id),
    };
  }
  return {
    name: deal.name,
    stage: deal.stage,
    value: String(deal.value),
    probability: String(deal.probability),
    close_date: deal.close_date ?? "",
    organization_id: asOption(deal.organization_id),
    contact_id: asOption(deal.contact_id),
  };
}

export function DealFields({
  deal,
  defaults,
  onDone,
  organizations,
  contacts,
}: BodyProps & { organizations: OrganizationRow[]; contacts: ContactRow[] }) {
  const save = useSaveDeal();
  const toast = useToast();
  const form = useForm<Values>({
    resolver: zodResolver(dealSchema),
    defaultValues: initialValues(deal, defaults),
  });

  return (
    <RecordForm
      form={form}
      initialFocus="name"
      onCancel={onDone}
      onSubmit={async (values) => {
        await save.mutateAsync({ id: deal?.id, payload: toDealPayload(values) });
        toast.show(deal ? "Deal saved" : "Deal added");
        onDone();
      }}
    >
      <div className="form-grid">
        <TextField name="name" label="Name" className="span-2" />
        <OrganizationSelect organizations={organizations} />
        <MainContactSelect contacts={contacts} organizations={organizations} />
        <StageSelect />
        <TextField name="close_date" label="Close date" type="date" optional />
        <TextField name="value" label="Value" affix="USD" inputMode="numeric" placeholder="0" />
        <TextField name="probability" label="Probability of close" affix="%" inputMode="numeric" />
      </div>
    </RecordForm>
  );
}

function OrganizationSelect({ organizations }: { organizations: OrganizationRow[] }) {
  return (
    <SelectField name="organization_id" label="Organization" optional>
      <option value="">No organization</option>
      {organizations.map((o) => (
        <option key={o.id} value={String(o.id)}>
          {o.name}
        </option>
      ))}
    </SelectField>
  );
}

function MainContactSelect({
  contacts,
  organizations,
}: {
  contacts: ContactRow[];
  organizations: OrganizationRow[];
}) {
  const { getValues, setValue } = useFormContext<Values>();
  const organizationId = useWatch<Values, "organization_id">({ name: "organization_id" });
  const organizationName = organizations.find((o) => String(o.id) === organizationId)?.name;
  const { atOrganization, others } = groupContacts(contacts, organizationId);

  // Picking a contact fills in an empty organization with theirs.
  const fillOrganization = (contactId: string) => {
    const picked = contacts.find((c) => String(c.id) === contactId);
    if (picked?.organization_id && !getValues("organization_id")) {
      setValue("organization_id", String(picked.organization_id));
    }
  };

  return (
    <SelectField
      name="contact_id"
      label="Main contact"
      optional
      options={{ onChange: (e) => fillOrganization(e.target.value) }}
    >
      <option value="">No main contact</option>
      {atOrganization.length ? (
        <optgroup label={`At ${organizationName}`}>
          {atOrganization.map((c) => (
            <option key={c.id} value={String(c.id)}>
              {c.name}
            </option>
          ))}
        </optgroup>
      ) : null}
      <optgroup label={atOrganization.length ? "Everyone else" : "Contacts"}>
        {others.map((c) => (
          <option key={c.id} value={String(c.id)}>
            {c.name}
            {c.organization_name ? `, ${c.organization_name}` : ""}
          </option>
        ))}
      </optgroup>
    </SelectField>
  );
}

function StageSelect() {
  const { setValue } = useFormContext<Values>();
  return (
    <SelectField
      name="stage"
      label="Stage"
      options={{
        // A new stage brings its usual probability (R-STG-1).
        onChange: (e) =>
          setValue("probability", String(DEFAULT_PROBABILITY[e.target.value as Stage])),
      }}
    >
      {STAGES.map((s) => (
        <option key={s} value={s}>
          {STAGE_LABELS[s]}
        </option>
      ))}
    </SelectField>
  );
}
