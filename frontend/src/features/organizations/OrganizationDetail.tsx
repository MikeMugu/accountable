import { Plus } from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { Empty, EmptyState, Loading, Money, PageHeader } from "../../ui/common";
import { AddedBy } from "../../ui/AddedBy";
import { ConfirmDelete, plural } from "../../ui/ConfirmDelete";
import { RecordActions } from "../../ui/RecordActions";
import { useToast } from "../../ui/Toast";
import { ContactFormDialog } from "../contacts/ContactForm";
import { StatusPill } from "../contacts/StatusPill";
import { DealFormDialog } from "../deals/DealForm";
import { CloseDate, StagePill } from "../deals/StagePill";
import { useDeleteOrganization, useOrganization } from "./api";
import { describeOrganizationDelete } from "./describe";
import { OrganizationFormDialog } from "./OrganizationForm";

/** An organization's details, contacts and deals (R-PAGE-1). */
export function OrganizationDetail() {
  const id = Number(useParams().id);
  const { data: org, isLoading, isError } = useOrganization(id);
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteOrganization();
  const [dialog, setDialog] = useState<"edit" | "delete" | "contact" | "deal" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  if (isError)
    return (
      <EmptyState title="Organization not found">
        It may have been deleted.{" "}
        <Link className="link" to="/organizations">
          Back to organizations
        </Link>
      </EmptyState>
    );
  if (isLoading || !org) return <Loading />;

  return (
    <>
      <PageHeader
        title={org.name}
        sub={[
          org.industry,
          plural(org.contacts.length, "contact"),
          plural(org.deals.length, "deal"),
        ]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <RecordActions onEdit={() => setDialog("edit")} onDelete={() => setDialog("delete")} />
        }
      />
      <div className="record">
        <section className="panel box" aria-label="Details">
          <div className="bh">
            <h2>Details</h2>
          </div>
          <dl className="details">
            <dt>Website</dt>
            <dd>
              {org.website ? (
                <a className="link" href={org.website} target="_blank" rel="noreferrer">
                  {org.website.replace(/^https?:\/\//, "")}
                </a>
              ) : (
                <Empty />
              )}
            </dd>
            <dt>Industry</dt>
            <dd>{org.industry ?? <Empty />}</dd>
            <dt>Notes</dt>
            <dd style={{ whiteSpace: "pre-wrap" }}>{org.notes ?? <Empty />}</dd>
          </dl>
          <AddedBy record={org} />
        </section>
        <div className="stack-col">
          <section className="panel box" aria-label="Contacts">
            <div className="bh">
              <h2>Contacts</h2>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => setDialog("contact")}
              >
                <Plus size={14} aria-hidden />
                Add contact
              </button>
            </div>
            {org.contacts.length === 0 ? (
              <p className="muted">No contacts here yet.</p>
            ) : (
              <div className="linked">
                {org.contacts.map((c) => (
                  <Link key={c.id} to={`/contacts/${c.id}`}>
                    <span>
                      <span className="l-name">{c.name}</span>
                      {c.job_title ? <span className="muted"> · {c.job_title}</span> : null}
                    </span>
                    <StatusPill status={c.status} />
                  </Link>
                ))}
              </div>
            )}
          </section>
          <section className="panel box" aria-label="Deals">
            <div className="bh">
              <h2>Deals</h2>
              <button
                type="button"
                className="btn btn-quiet btn-sm"
                onClick={() => setDialog("deal")}
              >
                <Plus size={14} aria-hidden />
                Add deal
              </button>
            </div>
            {org.deals.length === 0 ? (
              <p className="muted">No deals here yet.</p>
            ) : (
              <div className="linked">
                {org.deals.map((d) => (
                  <Link key={d.id} to={`/deals/${d.id}`}>
                    <span className="l-name">{d.name}</span>
                    <span className="l-meta">
                      <CloseDate date={d.close_date} late={d.is_late} />
                      <Money value={d.value} />
                      <StagePill stage={d.stage} />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
      <OrganizationFormDialog open={dialog === "edit"} onOpenChange={close} organization={org} />
      <ContactFormDialog open={dialog === "contact"} onOpenChange={close} organizationId={org.id} />
      <DealFormDialog
        open={dialog === "deal"}
        onOpenChange={close}
        defaults={{ organization_id: org.id }}
      />
      {dialog === "delete" ? (
        <ConfirmDelete
          open
          onOpenChange={close}
          title="Delete organization?"
          name={org.name}
          previewPath={`/organizations/${org.id}/delete-preview`}
          describe={describeOrganizationDelete}
          onConfirm={async () => {
            await remove.mutateAsync(org.id);
            toast.show("Organization deleted");
            navigate("/organizations");
          }}
        />
      ) : null}
    </>
  );
}
