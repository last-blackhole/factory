import { describe, expect, test } from "bun:test";
import { SAMPLE_ONTOLOGY } from "./ontology-data.ts";
import { NEUTRAL_ONTOLOGY } from "./ontology-fixture.ts";
import {
  isOutOfRole,
  neighborhood,
  searchObjects,
  selectionOf,
  stepMatch,
  visibleGraph,
  withRelated,
} from "./ontology-view.ts";
import { centerOn, fitView, isOnScreen, MAX_ZOOM, zoomAround } from "./viewport.ts";

const data = NEUTRAL_ONTOLOGY;

describe("the Callwell sample", () => {
  test("every relation points at an object, and the pitch's four links are there", () => {
    const ids = new Set(SAMPLE_ONTOLOGY.objects.map((o) => o.id));
    for (const r of SAMPLE_ONTOLOGY.relations) expect(ids.has(r.from) && ids.has(r.to)).toBe(true);
    const groups = new Set(SAMPLE_ONTOLOGY.groups.map((g) => g.id));
    for (const o of SAMPLE_ONTOLOGY.objects) expect(groups.has(o.group)).toBe(true);
    const links = SAMPLE_ONTOLOGY.relations.map((r) => `${r.from} ${r.label} ${r.to}`);
    expect(links).toContain("calls about claims");
    expect(links).toContain("claims covered by policies");
    expect(links).toContain("calls handled by users");
    expect(links).toContain("transfers transferred to users");
  });
});

describe("the neutral data", () => {
  test("has 4 groups and 20 objects, and every relation points at an object", () => {
    expect(data.groups).toHaveLength(4);
    expect(data.objects).toHaveLength(20);
    const ids = new Set(data.objects.map((o) => o.id));
    for (const r of data.relations) expect(ids.has(r.from) && ids.has(r.to)).toBe(true);
  });
});

describe("visibleGraph", () => {
  test("keeps only relations between two checked objects", () => {
    const { objects, relations } = visibleGraph(data, new Set(["a", "b", "c"]));
    expect(objects.map((o) => o.id)).toEqual(["a", "b", "c"]);
    expect(relations.map((r) => `${r.from}${r.to}`)).toEqual(["ab", "bc"]);
  });
});

test("withRelated adds the objects one relation away, in both directions", () => {
  expect([...withRelated(data, new Set(["a"]))].sort()).toEqual(["a", "b", "d", "f", "j"]);
});

test("neighborhood is the object, its relations, and the objects at their other end", () => {
  const near = neighborhood(data.relations, "g");
  expect([...near.objects].sort()).toEqual(["b", "f", "g", "i", "l"]);
  expect(near.relations.size).toBe(4);
});

describe("searchObjects", () => {
  test("matches names, subtitles, and fields, ignoring case", () => {
    expect(searchObjects(data.objects, "オブジェクトb")).toEqual(["b"]);
    expect(searchObjects(data.objects, "サブタイトルC")).toEqual(["c"]);
    expect(searchObjects(data.objects, "項目5")).toEqual(["c"]);
  });

  test("matches nothing for an empty query", () => {
    expect(searchObjects(data.objects, "  ")).toEqual([]);
  });
});

test("a role filter puts the other roles and the automatic objects out of focus", () => {
  expect(isOutOfRole("admin", "all")).toBe(false);
  expect(isOutOfRole("user", "user")).toBe(false);
  expect(isOutOfRole("admin", "user")).toBe(true);
  expect(isOutOfRole("auto", "admin")).toBe(true);
});

describe("viewport", () => {
  const size = { width: 1000, height: 500 };

  test("fitView centers the diagram and never zooms past 100 %", () => {
    expect(fitView({ x: 0, y: 0, w: 100, h: 100 }, size)).toEqual({ k: 1, x: 450, y: 200 });
    const big = fitView({ x: 0, y: 0, w: 1744, h: 436 }, size, 64);
    expect(big.k).toBe(0.5);
    expect(big.x + (1744 / 2) * big.k).toBe(500);
  });

  test("zoomAround keeps the point under the pointer, within the limits", () => {
    const view = zoomAround({ x: 0, y: 0, k: 1 }, 2, { x: 100, y: 50 });
    expect(view).toEqual({ k: 2, x: -100, y: -50 });
    expect(zoomAround({ x: 0, y: 0, k: 2 }, 10, { x: 0, y: 0 }).k).toBe(MAX_ZOOM);
  });

  test("centerOn brings a point of the diagram to the middle", () => {
    expect(centerOn({ x: 0, y: 0, k: 2 }, { x: 10, y: 20 }, size)).toEqual({
      k: 2,
      x: 480,
      y: 210,
    });
  });
});

test("stepMatch starts at either end and wraps around", () => {
  expect(stepMatch(3, -1, 1)).toBe(0);
  expect(stepMatch(3, -1, -1)).toBe(2);
  expect(stepMatch(3, 2, 1)).toBe(0);
  expect(stepMatch(3, 0, -1)).toBe(2);
});

test("isOnScreen is true only when the whole box is in view", () => {
  const view = { x: 0, y: 0, k: 1 };
  const size = { width: 100, height: 100 };
  expect(isOnScreen(view, { x: 10, y: 10, w: 50, h: 50 }, size)).toBe(true);
  expect(isOnScreen(view, { x: 60, y: 10, w: 50, h: 50 }, size)).toBe(false);
  expect(isOnScreen({ x: 0, y: 0, k: 2 }, { x: 10, y: 10, w: 50, h: 50 }, size)).toBe(false);
});

test("selectionOf drops a hidden selection and finds it among the matches", () => {
  expect(selectionOf("a", new Set(["a", "b"]), ["b", "a"])).toEqual({
    selectedId: "a",
    current: 1,
  });
  expect(selectionOf("a", new Set(["a"]), ["b"])).toEqual({ selectedId: "a", current: -1 });
  expect(selectionOf("a", new Set(["b"]), ["a"])).toEqual({ selectedId: null, current: -1 });
  expect(selectionOf(null, new Set(["a"]), [])).toEqual({ selectedId: null, current: -1 });
});
