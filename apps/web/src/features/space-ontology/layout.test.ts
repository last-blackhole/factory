import { describe, expect, test } from "bun:test";
import type { OntologyObject, OntologyRelation } from "./ontology-data.ts";
import { boundsOf, columnsOf, layoutOntology, nodeSize, routeEdge, textWidth } from "./layout.ts";

const object = (id: string, fields = 3): OntologyObject => ({
  id,
  name: `オブジェクト${id}`,
  sub: "サブ",
  group: "g",
  actor: "user",
  fields: Array.from({ length: fields }, (_, i) => ({ name: `項目${i + 1}`, key: i === 0 })),
});
const rel = (from: string, to: string): OntologyRelation => ({
  from,
  to,
  label: "",
  fromCard: "1",
  toCard: "0..n",
});

describe("columnsOf", () => {
  test("puts each object one column after the longest chain that leads to it", () => {
    const columns = columnsOf(
      ["a", "b", "c", "d"],
      [rel("a", "b"), rel("b", "c"), rel("a", "c"), rel("d", "c")],
    );
    expect(Object.fromEntries(columns)).toEqual({ a: 0, b: 1, c: 2, d: 0 });
  });

  test("cuts a cycle where it is entered, so it still flows left to right", () => {
    const columns = columnsOf(["b", "c", "a"], [rel("a", "b"), rel("b", "c"), rel("c", "b")]);
    expect(Object.fromEntries(columns)).toEqual({ a: 0, b: 1, c: 2 });
  });

  test("handles a cycle nothing points into, and ignores relations to hidden objects", () => {
    const columns = columnsOf(
      ["a", "b"],
      [rel("a", "b"), rel("b", "a"), rel("a", "x"), rel("a", "a")],
    );
    expect(Object.fromEntries(columns)).toEqual({ a: 0, b: 1 });
  });
});

describe("layoutOntology", () => {
  test("places columns left to right without overlapping boxes", () => {
    const objects = ["a", "b", "c", "d"].map((id) => object(id));
    const boxes = layoutOntology(objects, [rel("a", "b"), rel("a", "c"), rel("c", "d")], "full");
    const a = boxes.get("a")!;
    const b = boxes.get("b")!;
    const c = boxes.get("c")!;
    expect(b.x).toBeGreaterThan(a.x + a.w);
    expect(b.x).toBe(c.x);
    expect(Math.abs(b.y - c.y)).toBeGreaterThanOrEqual(b.h);
    expect(boxes.get("d")!.x).toBeGreaterThan(c.x + c.w);
  });

  test("orders a column by the rows of the related objects", () => {
    // y is related to the first object of the first column, x to the second: y goes on top.
    const boxes = layoutOntology(
      ["a", "b", "x", "y"].map((id) => object(id)),
      [rel("a", "y"), rel("b", "x")],
      "simple",
    );
    expect(boxes.get("y")!.y).toBeLessThan(boxes.get("x")!.y);
  });
});

describe("node size", () => {
  test("grows with the detail level", () => {
    const o = object("a", 4);
    const simple = nodeSize(o, "simple");
    const standard = nodeSize(o, "standard");
    const full = nodeSize(o, "full");
    expect(simple.h).toBeLessThan(standard.h);
    expect(standard.h).toBeLessThan(full.h);
    expect(nodeSize(object("a", 0), "standard").h).toBe(48);
  });

  test("counts wide characters as a full em", () => {
    expect(textWidth("あ", 10)).toBe(10);
    expect(textWidth("a", 10)).toBe(6);
  });
});

describe("routeEdge", () => {
  const box = (x: number, y: number) => ({ x, y, w: 100, h: 40 });

  test("goes from the right side to the left side of a node further right", () => {
    const route = routeEdge(box(0, 0), box(200, 100));
    expect(route.start).toEqual({ x: 100, y: 20 });
    expect(route.end).toEqual({ x: 200, y: 120 });
    expect([route.startSide, route.endSide]).toEqual([1, -1]);
    expect(route.mid).toEqual({ x: 150, y: 70 });
  });

  test("goes back from the left side to a node further left", () => {
    const route = routeEdge(box(200, 0), box(0, 0));
    expect(route.start).toEqual({ x: 200, y: 20 });
    expect(route.end).toEqual({ x: 100, y: 20 });
    expect([route.startSide, route.endSide]).toEqual([-1, 1]);
  });

  test("connects nodes in the same column on their right", () => {
    const route = routeEdge(box(0, 0), box(0, 100));
    expect([route.start.x, route.end.x]).toEqual([100, 100]);
    expect(route.mid.x).toBeGreaterThan(100);
  });
});

test("boundsOf covers every box, or nothing", () => {
  expect(boundsOf([])).toBeNull();
  expect(
    boundsOf([
      { x: 0, y: 0, w: 10, h: 10 },
      { x: 20, y: -5, w: 10, h: 10 },
    ]),
  ).toEqual({ x: 0, y: -5, w: 30, h: 15 });
});
