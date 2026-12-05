import { describe, expect, test } from "bun:test";
import type { InitiativeSummary, Signal } from "@/generated/api.ts";
import { demoFeed, type QuoteWriter } from "./demo-feed.ts";
import { arrivalOrder, replayScores } from "./replay.ts";

const initiative = (id: string, score: number | null, status = "proposed") =>
  ({ id, title: `施策 ${id}`, score, status }) as unknown as InitiativeSummary;
const real: Signal = {
  id: "real",
  kind: "deal",
  quote: "real",
  source: { location: "demo", position: "#1", fetchedAt: "2026-12-01T00:00:00.000Z" },
  initiativeIds: ["c"],
};
const write: QuoteWriter = (kind, title, n) => `${kind} ${title ?? "-"} ${n}`;
const initiatives = [
  initiative("a", 100),
  initiative("b", 70),
  initiative("c", 50),
  initiative("none", null),
  initiative("done", 90, "agreed"),
];

describe("demoFeed", () => {
  const feed = demoFeed([real], initiatives, write, new Date("2026-12-05T00:00:00Z"));

  test("adds made-up voices to the real ones, up to 200, the same every time", () => {
    expect(feed).toHaveLength(200);
    expect(feed.at(-1)).toBe(real);
    expect(demoFeed([real], initiatives, write, new Date())).toEqual(feed);
  });

  test("links made-up voices only to open initiatives with a score, over the ten weeks before", () => {
    const linked = new Set(feed.flatMap((signal) => signal.initiativeIds));
    expect([...linked].toSorted()).toEqual(["a", "b", "c"]);
    expect(feed.some((signal) => signal.initiativeIds.length === 0)).toBe(true);
    const times = feed.map((signal) => Date.parse(signal.source.fetchedAt));
    expect(Math.min(...times)).toBe(Date.parse("2026-09-22T00:00:00.000Z"));
    expect(Math.max(...times)).toBe(Date.parse("2026-12-01T00:00:00.000Z"));
  });

  test("the leader changes while the voices come in", () => {
    const order = arrivalOrder(feed);
    const open = initiatives.slice(0, 3);
    const leaders = new Set(
      order.map((_, i) => {
        const scores = replayScores(open, order, i + 1);
        return open.toSorted((x, y) => (scores.get(y.id) ?? 0) - (scores.get(x.id) ?? 0))[0]?.id;
      }),
    );
    expect(leaders.size).toBeGreaterThan(1);
  });

  test("ends today when there is no real voice", () => {
    const empty = demoFeed([], [], write, new Date("2026-12-05T00:00:00Z"));
    expect(empty).toHaveLength(200);
    expect(empty.at(-1)?.source.fetchedAt).toBe("2026-12-05T00:00:00.000Z");
    expect(empty.every((signal) => signal.initiativeIds.length === 0)).toBe(true);
  });
});
