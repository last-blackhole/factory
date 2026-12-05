import { cn } from "cn";
import { type PointerEvent, type Ref, useRef, useState } from "react";
import type { Actor, OntologyObject, OntologyRelation } from "./ontology-data.ts";
import { type ActorFilter, isOutOfRole, neighborhood } from "./ontology-view.ts";
import {
  type Box,
  CARD,
  type Detail,
  FIELD_ROW,
  HEAD,
  NAME_SIZE,
  type Point,
  routeEdge,
  shownFields,
  SMALL_SIZE,
} from "./layout.ts";
import type { View } from "./viewport.ts";

// Tailwind needs the class names written out in full.
const actorFill: Record<Actor, string> = {
  user: "fill-actor-user",
  admin: "fill-actor-admin",
  auto: "fill-actor-auto",
};

// The header of a card when every field shows, one color per group.
const entityFill = [
  "fill-entity-1",
  "fill-entity-2",
  "fill-entity-3",
  "fill-entity-4",
  "fill-entity-5",
  "fill-entity-6",
  "fill-entity-7",
  "fill-entity-8",
  "fill-entity-9",
  "fill-entity-10",
];
const groupFill = (groupIds: string[], group: string) =>
  entityFill[Math.max(0, groupIds.indexOf(group)) % entityFill.length] ?? "fill-entity-1";

// A press that moves less than this is a click.
const DRAG_THRESHOLD = 3;

type Drag =
  | { kind: "node"; id: string; from: Point; origin: Point; moved: boolean }
  | { kind: "pan"; from: Point; origin: View; moved: boolean };

type Props = {
  svgRef: Ref<SVGSVGElement>;
  label: string;
  view: View;
  objects: OntologyObject[];
  // The groups in order. Each group's objects share a header color.
  groupIds: string[];
  relations: OntologyRelation[];
  boxes: ReadonlyMap<string, Box>;
  detail: Detail;
  actorLabel: Record<Actor, string>;
  actorFilter: ActorFilter;
  showAllLabels: boolean;
  selectedId: string | null;
  matches: ReadonlySet<string>;
  onSelect: (id: string | null) => void;
  // A node got the keyboard focus.
  onFocusNode: (id: string) => void;
  onMoveNode: (id: string, to: Point) => void;
  onPan: (view: View) => void;
};

// The diagram: objects as boxes, relations as curves with their multiplicities at both ends.
export function OntologyCanvas(props: Props) {
  const { view, boxes, detail, selectedId } = props;
  const drag = useRef<Drag | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredEdge, setHoveredEdge] = useState<OntologyRelation | null>(null);

  // Hovering wins over the selection, so moving the pointer explores without losing the selection.
  const focusId = hoveredId ?? selectedId;
  const focus = focusId === null ? null : neighborhood(props.relations, focusId);

  const start = (e: PointerEvent<SVGElement>, next: Drag) => {
    drag.current = next;
    // Keep getting the moves when the pointer leaves the canvas.
    const svg = e.currentTarget.ownerSVGElement ?? e.currentTarget;
    svg.setPointerCapture?.(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.from.x;
    const dy = e.clientY - d.from.y;
    if (!d.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    d.moved = true;
    if (d.kind === "node")
      props.onMoveNode(d.id, { x: d.origin.x + dx / view.k, y: d.origin.y + dy / view.k });
    else props.onPan({ ...d.origin, x: d.origin.x + dx, y: d.origin.y + dy });
  };
  const end = () => {
    const d = drag.current;
    drag.current = null;
    if (!d || d.moved) return;
    if (d.kind === "node") props.onSelect(d.id === selectedId ? null : d.id);
    else props.onSelect(null);
  };

  const edges = props.relations.flatMap((r) => {
    const a = boxes.get(r.from);
    const b = boxes.get(r.to);
    return a && b ? [{ r, route: routeEdge(a, b) }] : [];
  });
  const edgeDimmed = (r: OntologyRelation) => focus !== null && !focus.relations.has(r);
  const full = detail === "full";
  const edgeStroke = (r: OntologyRelation) => {
    if (hoveredEdge === r) return "stroke-ring";
    if (full) return "stroke-entity-line";
    return focus?.relations.has(r) ? "stroke-foreground" : "stroke-muted-foreground";
  };
  const edgeWidth = (r: OntologyRelation) =>
    focus?.relations.has(r) || hoveredEdge === r ? 1.8 : full ? 1.2 : 1.1;
  const cardClass = full ? "fill-entity-card font-mono" : "fill-muted-foreground";

  return (
    <svg
      ref={props.svgRef}
      role="group"
      aria-label={props.label}
      className="size-full cursor-grab touch-none select-none active:cursor-grabbing"
      onPointerDown={(e) =>
        start(e, { kind: "pan", from: { x: e.clientX, y: e.clientY }, origin: view, moved: false })
      }
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={() => (drag.current = null)}
    >
      <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
        <g>
          {edges.map(({ r, route }) => (
            <g
              key={`${r.from}-${r.to}-${r.label}`}
              data-relation={`${r.from}->${r.to}`}
              className={cn("transition-opacity", edgeDimmed(r) && "opacity-15")}
              onPointerEnter={() => setHoveredEdge(r)}
              onPointerLeave={() => setHoveredEdge(null)}
            >
              <path
                d={route.d}
                fill="none"
                strokeLinejoin="round"
                className={edgeStroke(r)}
                strokeWidth={edgeWidth(r)}
              />
              {/* A wider, invisible line that is easier to hover. */}
              <path d={route.d} fill="none" stroke="transparent" strokeWidth={12} />
            </g>
          ))}
        </g>
        <g>
          {props.objects.map((o) => {
            const box = boxes.get(o.id);
            if (!box) return null;
            const dimmed =
              isOutOfRole(o.actor, props.actorFilter) ||
              (focus !== null && !focus.objects.has(o.id));
            return (
              <Node
                key={o.id}
                object={o}
                box={box}
                detail={detail}
                headerFill={groupFill(props.groupIds, o.group)}
                actorLabel={props.actorLabel[o.actor]}
                dimmed={dimmed}
                selected={o.id === selectedId}
                matched={props.matches.has(o.id)}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  start(e, {
                    kind: "node",
                    id: o.id,
                    from: { x: e.clientX, y: e.clientY },
                    origin: box,
                    moved: false,
                  });
                }}
                onEnter={() => setHoveredId(o.id)}
                onLeave={() => setHoveredId(null)}
                onActivate={() => props.onSelect(o.id === selectedId ? null : o.id)}
                onFocus={() => props.onFocusNode(o.id)}
              />
            );
          })}
        </g>
        <g className="pointer-events-none">
          {edges.map(({ r, route }) => {
            const named = props.showAllLabels || hoveredEdge === r;
            const dimmed = edgeDimmed(r);
            return (
              <g key={`${r.from}-${r.to}-${r.label}`} className={cn(dimmed && "opacity-15")}>
                <text
                  x={route.start.x + route.startSide * 6}
                  y={route.start.y - 5}
                  textAnchor={route.startSide === 1 ? "start" : "end"}
                  fontSize={10}
                  className={cardClass}
                >
                  {r.fromCard}
                </text>
                <text
                  x={route.end.x + route.endSide * 6}
                  y={route.end.y - 5}
                  textAnchor={route.endSide === 1 ? "start" : "end"}
                  fontSize={10}
                  className={cardClass}
                >
                  {r.toCard}
                </text>
                {named && (
                  <text
                    x={route.mid.x}
                    y={route.mid.y - 6}
                    textAnchor="middle"
                    fontSize={SMALL_SIZE}
                    paintOrder="stroke"
                    strokeWidth={4}
                    className="fill-foreground stroke-background"
                  >
                    {r.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      </g>
    </svg>
  );
}

type NodeProps = {
  object: OntologyObject;
  box: Box;
  detail: Detail;
  headerFill: string;
  actorLabel: string;
  dimmed: boolean;
  selected: boolean;
  matched: boolean;
  onPointerDown: (e: PointerEvent<SVGElement>) => void;
  onEnter: () => void;
  onLeave: () => void;
  onActivate: () => void;
  onFocus: () => void;
};

// The outline: the selection, a search match (dashed), or neither.
const frame = (selected: boolean, matched: boolean) => {
  if (selected) return { className: "stroke-ring", strokeWidth: 2.5 };
  if (matched) return { className: "stroke-brand", strokeWidth: 1.8, strokeDasharray: "4 3" };
  return { className: "stroke-border", strokeWidth: 1 };
};

function Node(props: NodeProps) {
  const { object, box, detail, headerFill, actorLabel, dimmed, selected, matched, ...on } = props;
  const { className: outline, ...stroke } = frame(selected, matched);
  const radius = detail === "full" ? CARD.radius : 8;
  return (
    <g
      role="button"
      tabIndex={0}
      aria-label={object.name}
      aria-pressed={selected}
      data-object={object.id}
      transform={`translate(${box.x},${box.y})`}
      className={cn("group cursor-pointer transition-opacity outline-none", dimmed && "opacity-25")}
      onFocus={on.onFocus}
      onPointerDown={on.onPointerDown}
      onPointerEnter={on.onEnter}
      onPointerLeave={on.onLeave}
      onKeyDown={(e) => {
        if (e.key !== "Enter" && e.key !== " ") return;
        e.preventDefault();
        on.onActivate();
      }}
    >
      <rect width={box.w} height={box.h} rx={radius} className="fill-card" />
      {/* The keyboard focus: a ring around the box, only when focused from the keyboard. */}
      <rect
        data-focus-ring
        x={-4}
        y={-4}
        width={box.w + 8}
        height={box.h + 8}
        rx={radius + 3}
        fill="none"
        strokeWidth={2}
        className="hidden stroke-ring group-focus-visible:block"
      />
      {detail === "simple" && (
        <>
          <rect
            x={0}
            y={6}
            width={4}
            height={box.h - 12}
            rx={2}
            className={actorFill[object.actor]}
          />
          <text x={14} y={21} fontSize={NAME_SIZE} className="fill-foreground font-medium">
            {object.name}
          </text>
        </>
      )}
      {detail === "standard" && (
        <>
          <rect
            x={0}
            y={6}
            width={4}
            height={box.h - 12}
            rx={2}
            className={actorFill[object.actor]}
          />
          <NodeDetails object={object} width={box.w} detail={detail} actorLabel={actorLabel} />
        </>
      )}
      {detail === "full" && <NodeCard object={object} box={box} headerFill={headerFill} />}
      {/* Drawn last, so the outline stays on top of the colored header. */}
      <rect
        width={box.w}
        height={box.h}
        rx={radius}
        fill="none"
        {...(detail === "full" && !selected && !matched
          ? { className: "stroke-entity-outline", strokeWidth: 1 }
          : { className: outline, ...stroke })}
      />
    </g>
  );
}

// The name, the subtitle with who works with the object, and the fields the detail level shows.
function NodeDetails(props: {
  object: OntologyObject;
  width: number;
  detail: Detail;
  actorLabel: string;
}) {
  const { object } = props;
  const fields = shownFields(object, props.detail);
  return (
    <>
      <text x={14} y={20} fontSize={NAME_SIZE} className="fill-foreground font-medium">
        {object.name}
      </text>
      <text x={14} y={37} fontSize={SMALL_SIZE} className="fill-muted-foreground">
        <tspan className={actorFill[object.actor]}>● </tspan>
        {object.sub} · {props.actorLabel}
      </text>
      {fields.length > 0 && (
        <line x1={0} x2={props.width} y1={HEAD} y2={HEAD} className="stroke-border" />
      )}
      {fields.map((f, i) => (
        <text
          key={f.name}
          x={14}
          y={HEAD + 18 + i * FIELD_ROW}
          fontSize={SMALL_SIZE}
          className={f.key ? "fill-foreground" : "fill-muted-foreground"}
        >
          {f.key ? "◆ " : "· "}
          {f.name}
        </text>
      ))}
    </>
  );
}

// Every field: a card whose header, in the group's color, holds the name, and whose body lists the
// fields in monospace.
function NodeCard(props: { object: OntologyObject; box: Box; headerFill: string }) {
  const { object, box } = props;
  const r = CARD.radius;
  return (
    <>
      {/* Rounded at the top only. */}
      <path
        d={`M0 ${r}a${r} ${r} 0 0 1 ${r}-${r}h${box.w - 2 * r}a${r} ${r} 0 0 1 ${r} ${r}v${CARD.head - r}H0z`}
        className={props.headerFill}
      />
      <text
        x={CARD.padX}
        y={CARD.head / 2}
        dominantBaseline="central"
        fontSize={CARD.nameSize}
        className="fill-brand-foreground font-semibold"
      >
        {object.name}
      </text>
      {object.fields.map((f, i) => (
        <text
          key={f.name}
          x={CARD.padX}
          y={CARD.head + CARD.baseline + i * CARD.row}
          fontSize={SMALL_SIZE}
          className="fill-entity-field font-mono"
        >
          {f.name}
        </text>
      ))}
    </>
  );
}
