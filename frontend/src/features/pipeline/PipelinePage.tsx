import {
  closestCorners,
  DndContext,
  type DragEndEvent,
  type DragOverEvent,
  DragOverlay,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import { arrayMove, sortableKeyboardCoordinates } from "@dnd-kit/sortable";
import { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router";

import type { DealRow } from "../../api/types";
import { type Stage, STAGE_LABELS, STAGES } from "../../lib/stages";
import { Loading, Money, PageHeader } from "../../ui/common";
import { DealFormDialog } from "../deals/DealForm";
import { usePipeline, useMoveDeal } from "./api";
import { columnOf, type Layout, layoutOf } from "./board";
import { DealCard } from "./DealCard";
import { columnDropId, PipelineColumn } from "./PipelineColumn";
import { StageBar } from "./StageBar";
import "./pipeline.css";

const KEYBOARD_CODES = { start: ["Space"], cancel: ["Escape"], end: ["Space"] };

export function PipelinePage() {
  const { data, isLoading } = usePipeline();
  const move = useMoveDeal();
  const navigate = useNavigate();
  const [adding, setAdding] = useState<Stage | null>(null);
  // While a card is dragged, the board shows this layout so cards make room for it.
  const [layout, setLayoutState] = useState<Layout | null>(null);
  // The handlers read the latest layout from here: key presses can arrive before a re-render.
  const layoutRef = useRef<Layout | null>(null);
  const setLayout = (next: Layout | null) => {
    layoutRef.current = next;
    setLayoutState(next);
  };
  const [activeId, setActiveId] = useState<number | null>(null);
  const recentlyDragged = useRef(false);

  /** Left and Right move a card to the next column, at about the same height; Up and Down move it within its column. */
  const columnKeys: KeyboardCoordinateGetter = (event, args) => {
    if (event.code !== "ArrowLeft" && event.code !== "ArrowRight")
      return sortableKeyboardCoordinates(event, args);
    event.preventDefault();
    const board = layoutRef.current ?? (data ? layoutOf(data) : null);
    const id = Number(args.active);
    const from = board ? columnOf(board, id) : undefined;
    if (!board || !from) return undefined;
    const to = STAGES[STAGES.indexOf(from) + (event.code === "ArrowRight" ? 1 : -1)];
    if (!to) return undefined;
    const others = board[to];
    const target = others[Math.min(board[from].indexOf(id), others.length - 1)];
    const rect = args.context.droppableRects.get(target ?? columnDropId(to));
    return rect ? { x: rect.left, y: rect.top } : undefined;
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnKeys, keyboardCodes: KEYBOARD_CODES }),
  );

  const dealsById = useMemo(() => {
    const map = new Map<number, DealRow>();
    data?.columns.forEach((c) => c.deals.forEach((d) => map.set(d.id, d)));
    return map;
  }, [data]);

  if (isLoading || !data) return <Loading />;
  const current = layout ?? layoutOf(data);
  const latest = () => layoutRef.current ?? layoutOf(data!);

  function containerOf(id: string | number, within: Layout = latest()): Stage | undefined {
    if (typeof id === "string" && id.startsWith("column-"))
      return id.slice("column-".length) as Stage;
    return columnOf(within, Number(id));
  }

  function onDragStart(event: DragStartEvent) {
    setActiveId(Number(event.active.id));
    setLayout(layoutOf(data!));
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    const from = containerOf(active.id);
    const to = containerOf(over.id);
    if (!from || !to || from === to) return;
    const base = latest();
    const id = Number(active.id);
    const target = base[to].filter((x) => x !== id);
    const overIndex = target.indexOf(Number(over.id));
    target.splice(overIndex >= 0 ? overIndex : target.length, 0, id);
    setLayout({ ...base, [from]: base[from].filter((x) => x !== id), [to]: target });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const id = Number(active.id);
    const finalLayout = { ...latest() };
    const to = containerOf(active.id, finalLayout);
    if (over && to) {
      const overStage = containerOf(over.id, finalLayout);
      if (overStage === to && typeof over.id === "number") {
        const from = finalLayout[to].indexOf(id);
        const into = finalLayout[to].indexOf(over.id);
        if (from >= 0 && into >= 0) finalLayout[to] = arrayMove(finalLayout[to], from, into);
      }
      const deal = dealsById.get(id);
      const position = finalLayout[to].indexOf(id);
      const original = data!.columns
        .find((c) => c.stage === deal?.stage)
        ?.deals.findIndex((d) => d.id === id);
      if (deal && (deal.stage !== to || position !== original)) move({ id, stage: to, position });
    }
    recentlyDragged.current = true;
    setTimeout(() => (recentlyDragged.current = false), 0);
    setActiveId(null);
    setLayout(null);
  }

  function open(deal: DealRow) {
    if (activeId !== null || recentlyDragged.current) return;
    navigate(`/deals/${deal.id}`);
  }

  const openStages = data.columns.filter((c) => c.is_open);
  const active = activeId !== null ? dealsById.get(activeId) : undefined;

  return (
    <>
      <PageHeader
        title="Pipeline"
        sub="Drag a card to change its stage or its place in a column."
      />
      <section className="panel summary" aria-label="Open pipeline">
        <div className="row">
          <div className="big">
            <div className="l">Open pipeline</div>
            <div className="v" data-testid="board-open-value">
              <Money value={data.totals.open_value} />
            </div>
          </div>
          <div className="big">
            <div className="l">Expected revenue</div>
            <div className="v" data-testid="board-expected">
              <Money value={data.totals.expected_revenue} />
            </div>
          </div>
          <div className="bar-wrap">
            <StageBar
              segments={openStages.map((c) => ({ stage: c.stage, value: c.total_value }))}
            />
          </div>
        </div>
      </section>

      <div className="board-scroll">
        <div className="board" aria-hidden>
          <div style={{ gridColumn: "1 / span 4" }} />
          <div className="closed-label">Closed · last {data.closed_window_days} days</div>
        </div>
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={onDragStart}
          onDragOver={onDragOver}
          onDragEnd={onDragEnd}
          onDragCancel={() => {
            setActiveId(null);
            setLayout(null);
          }}
          accessibility={{
            screenReaderInstructions: {
              draggable:
                "To pick up a deal, press Space. Use the arrow keys to move it, Space to drop it, or Escape to cancel. Press Enter to open it.",
            },
          }}
        >
          <div className="board">
            {data.columns.map((column) => (
              <PipelineColumn
                key={column.stage}
                column={column}
                deals={current[column.stage].map((id) => dealsById.get(id)!).filter(Boolean)}
                onOpen={open}
                onAdd={() => setAdding(column.stage)}
              />
            ))}
          </div>
          <DragOverlay>{active ? <DealCard deal={active} dragging /> : null}</DragOverlay>
        </DndContext>
      </div>
      <DealFormDialog
        open={adding !== null}
        onOpenChange={(o) => !o && setAdding(null)}
        defaults={{ stage: adding ?? "new" }}
      />
      <span className="sr-only" aria-live="polite">
        {adding ? `Adding a deal to ${STAGE_LABELS[adding]}` : ""}
      </span>
    </>
  );
}
