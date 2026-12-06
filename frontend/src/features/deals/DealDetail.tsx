import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";

import { Empty, EmptyState, Loading, Money, PageHeader } from "../../ui/common";
import { AddedBy } from "../../ui/AddedBy";
import { ConfirmDelete } from "../../ui/ConfirmDelete";
import { RecordActions } from "../../ui/RecordActions";
import { useToast } from "../../ui/Toast";
import { Timeline } from "../activities/Timeline";
import { useDeal, useDeleteDeal } from "./api";
import { DealFormDialog } from "./DealForm";
import { describeDealDelete } from "./describe";
import { CloseDate, StagePill } from "./StagePill";

/** A deal's details, links to its organization and main contact, and its timeline (R-PAGE-3). */
export function DealDetail() {
  const id = Number(useParams().id);
  const { data: deal, isLoading, isError } = useDeal(id);
  const navigate = useNavigate();
  const toast = useToast();
  const remove = useDeleteDeal();
  const [dialog, setDialog] = useState<"edit" | "delete" | null>(null);
  const close = (open: boolean) => !open && setDialog(null);

  if (isError)
    return (
      <EmptyState title="Deal not found">
        It may have been deleted.{" "}
        <Link className="link" to="/deals">
          Back to deals
        </Link>
      </EmptyState>
    );
  if (isLoading || !deal) return <Loading />;

  return (
    <>
      <PageHeader
        title={deal.name}
        after={<StagePill stage={deal.stage} />}
        sub={deal.organization?.name ?? "No organization"}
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
            <dt>Value</dt>
            <dd>
              <Money value={deal.value} /> <span className="faint">USD</span>
            </dd>
            <dt>Stage</dt>
            <dd>
              <StagePill stage={deal.stage} />
            </dd>
            <dt>Probability</dt>
            <dd className="num">{deal.probability}%</dd>
            <dt>Close date</dt>
            <dd>
              <CloseDate date={deal.close_date} late={deal.is_late} />
            </dd>
            <dt>Organization</dt>
            <dd>
              {deal.organization ? (
                <Link className="link" to={`/organizations/${deal.organization.id}`}>
                  {deal.organization.name}
                </Link>
              ) : (
                <Empty />
              )}
            </dd>
            <dt>Main contact</dt>
            <dd>
              {deal.contact ? (
                <Link className="link" to={`/contacts/${deal.contact.id}`}>
                  {deal.contact.name}
                </Link>
              ) : (
                <Empty />
              )}
            </dd>
          </dl>
          <AddedBy record={deal} />
        </section>
        <Timeline
          owner={{ kind: "deals", id: deal.id }}
          defaults={{ deal_id: deal.id, contact_id: deal.contact_id }}
        />
      </div>
      <DealFormDialog open={dialog === "edit"} onOpenChange={close} deal={deal} />
      {dialog === "delete" ? (
        <ConfirmDelete
          open
          onOpenChange={close}
          title="Delete deal?"
          name={deal.name}
          previewPath={`/deals/${deal.id}/delete-preview`}
          describe={describeDealDelete}
          onConfirm={async () => {
            await remove.mutateAsync(deal.id);
            toast.show("Deal deleted");
            navigate("/deals");
          }}
        />
      ) : null}
    </>
  );
}
