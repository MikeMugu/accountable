import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { CalendarDays } from "lucide-react";
import type { CSSProperties, KeyboardEvent } from "react";

import type { DealRow } from "../../api/types";
import { initials, shortDate } from "../../lib/format";
import { isOpen } from "../../lib/stages";
import { Money } from "../../ui/common";
import { LateBadge } from "../deals/StagePill";

/** A deal on the board. Closed cards are more compact (R-PIPE-2). */
export function DealCard({ deal, dragging = false }: { deal: DealRow; dragging?: boolean }) {
  const open = isOpen(deal.stage);
  return (
    <div className={`card${dragging ? " dragging" : ""}`}>
      <div className="top-row">
        <span className="c-name">{deal.name}</span>
        <Money value={deal.value} short className="c-val" />
      </div>
      <div className="c-org">{deal.organization_name ?? "No organization"}</div>
      {open ? (
        <>
          <div className="bottom">
            {deal.contact_name ? (
              <span className="av" title={deal.contact_name}>
                {initials(deal.contact_name)}
              </span>
            ) : null}
            {deal.close_date ? (
              <span className={deal.is_late ? "late-text" : ""}>{shortDate(deal.close_date)}</span>
            ) : (
              <span>No date</span>
            )}
            {deal.is_late ? <LateBadge /> : null}
            <span className="prob">{deal.probability}%</span>
          </div>
          <div className="probbar" aria-hidden>
            <i style={{ width: `${deal.probability}%` }} />
          </div>
        </>
      ) : (
        <div className="bottom">
          <CalendarDays size={12} aria-hidden />
          {deal.close_date ? shortDate(deal.close_date) : "No date"}
        </div>
      )}
    </div>
  );
}

type SortableProps = { deal: DealRow; onOpen: (deal: DealRow) => void };

export function SortableDealCard({ deal, onOpen }: SortableProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: deal.id,
  });
  const style: CSSProperties = {
    transform: CSS.Translate.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
  };
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      role="button"
      tabIndex={0}
      aria-roledescription="Deal card"
      aria-label={`${deal.name}, ${deal.organization_name ?? "no organization"}`}
      data-testid={`deal-card-${deal.id}`}
      className="card-slot"
      onClick={() => onOpen(deal)}
      onKeyDown={(e: KeyboardEvent<HTMLDivElement>) => {
        listeners?.onKeyDown?.(e);
        if (e.key === "Enter" && !e.defaultPrevented) onOpen(deal);
      }}
    >
      <DealCard deal={deal} />
    </div>
  );
}
