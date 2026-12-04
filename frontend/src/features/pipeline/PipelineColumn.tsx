import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";

import type { DealRow, PipelineColumn as Column } from "../../api/types";
import { shortMoney } from "../../lib/format";
import { SortableDealCard } from "./DealCard";

type Props = {
  column: Column;
  /** The cards in their current order, which changes while a card is dragged over. */
  deals: DealRow[];
  onOpen: (deal: DealRow) => void;
  onAdd: () => void;
};

export function columnDropId(stage: string) {
  return `column-${stage}`;
}

/** A stage column: a solid header with its figures, its cards and "Add deal" (R-PIPE-5, R-PIPE-7). */
export function PipelineColumn({ column, deals, onOpen, onAdd }: Props) {
  const { setNodeRef, isOver } = useDroppable({
    id: columnDropId(column.stage),
    data: { stage: column.stage },
  });
  return (
    <section
      className={`col ${column.is_open ? "" : "closed"}${isOver ? " over" : ""}`}
      aria-label={`${column.label} column`}
      data-testid={`column-${column.stage}`}
    >
      <header className={`col-h h-${column.stage}`}>
        <div className="t">
          <span>{column.label}</span>
          <span className="num" data-testid="column-count">
            {column.count}
          </span>
        </div>
        <div className="f">
          <span title="Total value" data-testid="column-value">
            {shortMoney(column.total_value)}
          </span>
          <span title="Expected revenue" data-testid="column-expected">
            exp {shortMoney(column.expected_revenue)}
          </span>
        </div>
      </header>
      <SortableContext items={deals.map((d) => d.id)} strategy={verticalListSortingStrategy}>
        <div ref={setNodeRef} className="col-cards">
          {deals.map((deal) => (
            <SortableDealCard key={deal.id} deal={deal} onOpen={onOpen} />
          ))}
        </div>
      </SortableContext>
      <button
        type="button"
        className="add"
        onClick={onAdd}
        aria-label={`Add deal to ${column.label}`}
      >
        <Plus size={14} aria-hidden />
        Add deal
      </button>
    </section>
  );
}
