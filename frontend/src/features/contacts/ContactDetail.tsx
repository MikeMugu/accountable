import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { Empty, EmptyState, Loading, Money, PageHeader } from "../../ui/common";
import { AddedBy } from "../../ui/AddedBy";
import { ConfirmDelete } from "../../ui/ConfirmDelete";
import { RecordActions } from "../../ui/RecordActions";
import { useToast } from "../../ui/Toast";
import { Timeline } from "../activities/Timeline";
import { StagePill } from "../deals/StagePill";
import { useContact, useDeleteContact } from "./api";
import { ContactFormDialog } from "./ContactForm";
import { describeContactDelete } from "./describe";
import { StatusPill } from "./StatusPill";

/** A contact's details, organization, deals and timeline (R-PAGE-2). */
export function ContactDetail() {
  const id = Number(useParams().id);
  const { data: contact, isLoading, isError } = useContact(id);
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteContact();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  if (isError)
    return (
      <EmptyState title="Contact not found">
        It may have been deleted.{" "}
        <Link className="link" to="/contacts">
          Back to contacts
        </Link>
      </EmptyState>
    );
  if (isLoading || !contact) return <Loading />;

  return (
    <>
      <PageHeader
        title={contact.name}
        after={<StatusPill status={contact.status} />}
        sub={[contact.job_title, contact.organization?.name].filter(Boolean).join(", ") || " "}
        actions={
          <RecordActions onEdit={() => setDialog("edit")} onDelete={() => setDialog("delete")} />
        }
      />
      <div className="record">
        <div className="stack-col">
          <section className="panel box" aria-label="Details">
            <div className="bh">
              <h2>Details</h2>
            </div>
            <dl className="details">
              <dt>Organization</dt>
              <dd>
                {contact.organization ? (
                  <Link className="link" to={`/organizations/${contact.organization.id}`}>
                    {contact.organization.name}
                  </Link>
                ) : (
                  <Empty />
                )}
              </dd>
              <dt>Job title</dt>
              <dd>{contact.job_title ?? <Empty />}</dd>
              <dt>Email</dt>
              <dd>
                {contact.email ? (
                  <a className="link" href={`mailto:${contact.email}`}>
                    {contact.email}
                  </a>
                ) : (
                  <Empty />
                )}
              </dd>
              <dt>Phone</dt>
              <dd className="num">{contact.phone ?? <Empty />}</dd>
              <dt>Status</dt>
              <dd>
                <StatusPill status={contact.status} />
              </dd>
            </dl>
            <AddedBy record={contact} />
          </section>
          <section className="panel box" aria-label="Deals">
            <div className="bh">
              <h2>Deals</h2>
            </div>
            {contact.deals.length === 0 ? (
              <p className="muted">No deals with this contact yet.</p>
            ) : (
              <div className="linked">
                {contact.deals.map((d) => (
                  <Link key={d.id} to={`/deals/${d.id}`}>
                    <span className="l-name">{d.name}</span>
                    <span className="l-meta">
                      <Money value={d.value} short />
                      <StagePill stage={d.stage} />
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>
        <Timeline
          owner={{ kind: "contacts", id: contact.id }}
          defaults={{ contact_id: contact.id }}
        />
      </div>
      <ContactFormDialog open={dialog === "edit"} onOpenChange={close} contact={contact} />
      {dialog === "delete" ? (
        <ConfirmDelete
          open
          onOpenChange={close}
          title="Delete contact?"
          name={contact.name}
          previewPath={`/contacts/${contact.id}/delete-preview`}
          describe={describeContactDelete}
          onConfirm={async () => {
            await remove.mutateAsync(contact.id);
            toast.show("Contact deleted");
            navigate("/contacts");
          }}
        />
      ) : null}
    </>
  );
}
