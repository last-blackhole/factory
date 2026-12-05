import { describe, expect, test } from "bun:test";
import type { InitiativeSummary, Signal } from "@/generated/api.ts";
import { arrivalOrder, isoWeek, replayScores, weekEnds } from "./replay.ts";

const signal = (id: string, day: string, initiativeIds: string[]): Signal => ({
  id,
  kind: "inquiry",
  quote: id,
  source: { location: "demo", position: "#1", fetchedAt: `2026-11-${day}T00:00:00.000Z` },
  initiativeIds,
});
const initiative = (id: string, score: number | null) =>
  ({ id, score }) as unknown as InitiativeSummary;

describe("replay", () => {
  test("plays the voices back oldest first", () => {
    const order = arrivalOrder([
      signal("b", "20", []),
      signal("a", "24", []),
      signal("c", "20", []),
    ]);
    expect(order.map((s) => s.id)).toEqual(["b", "c", "a"]);
  });

  test("an initiative grows from a share of its score to its score as its evidence arrives", () => {
    const order = [signal("s1", "20", ["a"]), signal("s2", "21", ["b"]), signal("s3", "22", ["b"])];
    const initiatives = [
      initiative("a", 100),
      initiative("b", 150),
      initiative("c", 50),
      initiative("d", null),
    ];

    expect(Object.fromEntries(replayScores(initiatives, order, 0))).toEqual({
      a: 25,
      b: 37.5,
      c: 50,
      d: null,
    });
    // "a" overtakes "b" once its only voice is in, then "b" comes back as its voices arrive.
    expect(Object.fromEntries(replayScores(initiatives, order, 1))).toEqual({
      a: 100,
      b: 37.5,
      c: 50,
      d: null,
    });
    expect(Object.fromEntries(replayScores(initiatives, order, 3))).toEqual({
      a: 100,
      b: 150,
      c: 50,
      d: null,
    });
  });

  test("says how many voices are in at the end of each week", () => {
    // Friday and Saturday of week 47, then Tuesday of week 48.
    const order = [signal("s1", "20", []), signal("s2", "21", []), signal("s3", "24", [])];
    expect(weekEnds(order)).toEqual([2, 3]);
    expect(weekEnds([])).toEqual([]);
  });

  test("counts ISO weeks", () => {
    expect(isoWeek(new Date("2026-12-05T00:00:00Z"))).toBe(49);
    expect(isoWeek(new Date("2026-01-01T00:00:00Z"))).toBe(1);
    expect(isoWeek(new Date("2027-01-01T00:00:00Z"))).toBe(53);
  });
});
