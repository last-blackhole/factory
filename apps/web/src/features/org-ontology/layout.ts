import type { OntologyObject, OntologyRelation } from "./ontology-data.ts";

// How much of each object the diagram shows: its name, its key fields, or every field.
export type Detail = "simple" | "standard" | "full";

export type Point = { x: number; y: number };
export type Box = { x: number; y: number; w: number; h: number };

const COLUMN_GAP = 110;
const ROW_GAP = 22;
const MIN_WIDTH = 150;
const MAX_WIDTH = 280;
const PADDING_X = 14;
export const NAME_SIZE = 13;
export const SMALL_SIZE = 11;
const HEAD_SIMPLE = 34;
export const HEAD = 48;
export const FIELD_ROW = 18;
const FIELDS_PADDING = 12;

// The card for every field: a header with the name, then one monospace row per field.
export const CARD = {
  head: 24,
  row: 20,
  padX: 10,
  // From the top of a row to the baseline of its text.
  baseline: 17,
  bottom: 7,
  radius: 8,
  nameSize: 12,
} as const;

// Wide (CJK) characters take a full em; the rest about half. Close enough to size a box without measuring.
export const textWidth = (text: string, size: number): number =>
  [...text].reduce(
    (sum, char) => sum + ((char.codePointAt(0) ?? 0) > 0x2e7f ? size : size * 0.6),
    0,
  );

export const shownFields = (object: OntologyObject, detail: Detail) =>
  detail === "simple"
    ? []
    : detail === "standard"
      ? object.fields.filter((f) => f.key)
      : object.fields;

export function nodeSize(object: OntologyObject, detail: Detail): { w: number; h: number } {
  const fields = shownFields(object, detail);
  if (detail === "full") {
    const texts = [
      textWidth(object.name, CARD.nameSize),
      ...fields.map((f) => textWidth(f.name, SMALL_SIZE)),
    ];
    const w = Math.min(
      MAX_WIDTH,
      Math.max(MIN_WIDTH, Math.ceil(Math.max(...texts)) + CARD.padX * 2),
    );
    return { w, h: CARD.head + fields.length * CARD.row + CARD.bottom };
  }
  const texts = [
    textWidth(object.name, NAME_SIZE) + 16,
    ...(detail === "simple" ? [] : [textWidth(object.sub, SMALL_SIZE) + 16]),
    ...fields.map((f) => textWidth(f.name, SMALL_SIZE) + 16),
  ];
  const w = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, Math.ceil(Math.max(...texts)) + PADDING_X * 2));
  if (detail === "simple") return { w, h: HEAD_SIMPLE };
  return { w, h: HEAD + (fields.length > 0 ? fields.length * FIELD_ROW + FIELDS_PADDING : 0) };
}

// The column of each object: the longest chain of relations that leads to it. Relations that close a
// cycle are left out, so a cycle still flows left to right.
export function columnsOf(ids: string[], relations: OntologyRelation[]): Map<string, number> {
  const out = new Map(ids.map((id) => [id, [] as string[]]));
  for (const r of relations) {
    if (r.from !== r.to && out.has(r.to)) out.get(r.from)?.push(r.to);
  }
  const state = new Map<string, "open" | "done">();
  const order: string[] = [];
  const forward = new Map(ids.map((id) => [id, [] as string[]]));
  const visit = (id: string) => {
    state.set(id, "open");
    for (const next of out.get(id) ?? []) {
      const s = state.get(next);
      if (s === "open") continue; // closes a cycle
      forward.get(id)?.push(next);
      if (s === undefined) visit(next);
    }
    state.set(id, "done");
    order.push(id);
  };
  // Start from objects nothing points to, so a cycle is cut where it is entered.
  const pointedTo = new Set([...out.values()].flat());
  for (const id of [...ids.filter((id) => !pointedTo.has(id)), ...ids]) {
    if (!state.has(id)) visit(id);
  }
  const column = new Map(ids.map((id) => [id, 0]));
  for (const id of order.reverse()) {
    for (const next of forward.get(id) ?? []) {
      column.set(next, Math.max(column.get(next) ?? 0, (column.get(id) ?? 0) + 1));
    }
  }
  return column;
}

// Places every object: columns left to right, and within a column, near the objects it is related to.
export function layoutOntology(
  objects: OntologyObject[],
  relations: OntologyRelation[],
  detail: Detail,
): Map<string, Box> {
  const ids = objects.map((o) => o.id);
  const column = columnsOf(ids, relations);
  const columns: string[][] = [];
  for (const id of ids) (columns[column.get(id) ?? 0] ??= []).push(id);
  orderColumns(columns, column, relations);
  const size = new Map(objects.map((o) => [o.id, nodeSize(o, detail)]));
  return placeColumns(columns, (id) => size.get(id) ?? { w: MIN_WIDTH, h: HEAD });
}

// Orders each column by the average row of the related objects, sweeping right then left, so
// relations cross less.
function orderColumns(
  columns: string[][],
  column: ReadonlyMap<string, number>,
  relations: OntologyRelation[],
) {
  const neighbors = new Map<string, string[]>();
  for (const r of relations) {
    if (!column.has(r.from) || !column.has(r.to)) continue;
    neighbors.set(r.from, [...(neighbors.get(r.from) ?? []), r.to]);
    neighbors.set(r.to, [...(neighbors.get(r.to) ?? []), r.from]);
  }
  const row = new Map<string, number>();
  columns.forEach((col) => col.forEach((id, i) => row.set(id, i)));
  const averageRow = (id: string, fallback: number, side: (c: number) => boolean) => {
    const near = (neighbors.get(id) ?? []).filter((n) => side(column.get(n) ?? 0));
    if (near.length === 0) return fallback;
    return near.reduce((sum, n) => sum + (row.get(n) ?? 0), 0) / near.length;
  };
  const sortColumn = (col: string[] = [], side: (c: number) => boolean) => {
    const weight = new Map(col.map((id, i) => [id, averageRow(id, i, side)]));
    col.sort((a, b) => (weight.get(a) ?? 0) - (weight.get(b) ?? 0));
    col.forEach((id, i) => row.set(id, i));
  };
  for (let sweep = 0; sweep < 4; sweep++) {
    for (let c = 1; c < columns.length; c++) sortColumn(columns[c], (n) => n < c);
    for (let c = columns.length - 2; c >= 0; c--) sortColumn(columns[c], (n) => n > c);
  }
}

// Stacks each column around y = 0, the columns side by side.
function placeColumns(
  columns: string[][],
  sizeOf: (id: string) => { w: number; h: number },
): Map<string, Box> {
  const boxes = new Map<string, Box>();
  let x = 0;
  for (const col of columns.filter(Boolean)) {
    const sizes = col.map(sizeOf);
    let y = -(sizes.reduce((sum, b) => sum + b.h, 0) + ROW_GAP * (col.length - 1)) / 2;
    col.forEach((id) => {
      const { w, h } = sizeOf(id);
      boxes.set(id, { x, y, w, h });
      y += h + ROW_GAP;
    });
    x += Math.max(...sizes.map((b) => b.w)) + COLUMN_GAP;
  }
  return boxes;
}

export function boundsOf(boxes: Iterable<Box>): Box | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const b of boxes) {
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.w);
    maxY = Math.max(maxY, b.y + b.h);
  }
  return minX === Infinity ? null : { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

type EdgeRoute = {
  d: string;
  start: Point;
  end: Point;
  mid: Point;
  // Which way each end leaves its node: 1 to the right, -1 to the left.
  startSide: 1 | -1;
  endSide: 1 | -1;
};

// A curve from one node's side to the other's. Nodes stacked in the same column connect on their right.
export function routeEdge(a: Box, b: Box): EdgeRoute {
  const ay = a.y + a.h / 2;
  const by = b.y + b.h / 2;
  let start: Point;
  let end: Point;
  let startSide: 1 | -1;
  let endSide: 1 | -1;
  if (b.x >= a.x + a.w) {
    [start, end, startSide, endSide] = [{ x: a.x + a.w, y: ay }, { x: b.x, y: by }, 1, -1];
  } else if (b.x + b.w <= a.x) {
    [start, end, startSide, endSide] = [{ x: a.x, y: ay }, { x: b.x + b.w, y: by }, -1, 1];
  } else {
    [start, end, startSide, endSide] = [{ x: a.x + a.w, y: ay }, { x: b.x + b.w, y: by }, 1, 1];
  }
  const pull = Math.max(50, Math.abs(end.x - start.x) / 2);
  const c1 = { x: start.x + startSide * pull, y: start.y };
  const c2 = { x: end.x + endSide * pull, y: end.y };
  const mid = {
    x: (start.x + 3 * c1.x + 3 * c2.x + end.x) / 8,
    y: (start.y + 3 * c1.y + 3 * c2.y + end.y) / 8,
  };
  const d = `M${start.x},${start.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${end.x},${end.y}`;
  return { d, start, end, mid, startSide, endSide };
}
