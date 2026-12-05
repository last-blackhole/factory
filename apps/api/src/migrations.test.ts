// Applies the real migrations and checks what the database itself enforces (physical-design.md
// section 7), and that every seed migration applies cleanly with foreign keys on.
import { beforeEach, describe, expect, test } from "bun:test";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { createTestDatabase, insertRow, isSeedMigration } from "./test-support.ts";

let db: D1Database;
beforeEach(() => {
  db = createTestDatabase();
});

const at = 1796094000000;
const run = (sql: string, ...params: (string | number | null)[]) =>
  db
    .prepare(sql)
    .bind(...params)
    .run();
const rows = async <T>(sql: string): Promise<T[]> =>
  ((await db.prepare(sql).all()) as { results: T[] }).results;

const signal = (id: string, over: Record<string, string | number | null> = {}) =>
  insertRow(db, "signals", {
    id,
    kind: "inquiry",
    quote: "承認ボタンが見つからない",
    source_location: `demo:${id}`,
    source_position: "1 件目",
    fetched_at: at,
    ...over,
  });

const initiative = (id: string, over: Record<string, string | number | null> = {}) =>
  insertRow(db, "initiatives", {
    id,
    title: "請求の承認",
    problem: "操作が多い",
    baseline_nav_entries: 5,
    baseline_concepts: 12,
    baseline_settings: 9,
    baseline_operations: 7,
    created_at: at,
    ...over,
  });

const candidate = (
  id: string,
  initiativeId: string,
  over: Record<string, string | number | null> = {},
) =>
  insertRow(db, "initiative_candidates", {
    id,
    initiative_id: initiativeId,
    approach: "extend",
    title: "案",
    summary: "何をするか",
    reach: 120,
    impact: 2,
    confidence: 0.8,
    effort: 2,
    nav_entries: 5,
    concepts: 12,
    settings: 9,
    operations: 2,
    ...over,
  });

const decision = (
  number: number,
  initiativeId: string,
  over: Record<string, string | number | null> = {},
) =>
  insertRow(db, "initiative_decisions", {
    number,
    initiative_id: initiativeId,
    candidate_id: "c1",
    conclusion: "reuse",
    reason: "理由",
    scheduled_on: "2026-12-19",
    judged_on: "2027-01-16",
    decided_by: "taiki",
    decided_at: at,
    prompt: "プロンプト",
    ...over,
  });

describe("the database rejects", () => {
  test("a signal without a quote or source, or with a blank one", async () => {
    await expect(signal("s1", { source_location: null })).rejects.toThrow(/NOT NULL/);
    await expect(signal("s2", { source_position: "   " })).rejects.toThrow(
      /signals_not_blank_check/,
    );
    await expect(signal("s3", { quote: "" })).rejects.toThrow(/signals_not_blank_check/);
    await expect(signal("s4", { kind: "rumor" })).rejects.toThrow(/signals_kind_check/);
  });

  test("a second signal from the same source", async () => {
    await signal("s1", { source_location: "demo:a" });
    await expect(signal("s2", { source_location: "demo:a" })).rejects.toThrow(
      /UNIQUE constraint failed: signals\.kind/,
    );
  });

  test("evidence missing its signal or its initiative, and a second link for the same pair", async () => {
    await signal("s1");
    await initiative("i1");
    const link = (id: string, signalId: string, initiativeId: string) =>
      insertRow(db, "evidence", {
        id,
        signal_id: signalId,
        initiative_id: initiativeId,
        created_at: at,
      });
    await expect(link("e1", "nope", "i1")).rejects.toThrow(/FOREIGN KEY/);
    await expect(link("e2", "s1", "nope")).rejects.toThrow(/FOREIGN KEY/);
    await link("e3", "s1", "i1");
    await expect(link("e4", "s1", "i1")).rejects.toThrow(/UNIQUE constraint failed: evidence\./);
  });

  test("deleting a signal that is evidence, and a candidate that was chosen", async () => {
    await signal("s1");
    await initiative("i1");
    await candidate("c1", "i1");
    await insertRow(db, "evidence", {
      id: "e1",
      signal_id: "s1",
      initiative_id: "i1",
      created_at: at,
    });
    await decision(1, "i1");
    await expect(run("DELETE FROM signals WHERE id = 's1'")).rejects.toThrow(/FOREIGN KEY/);
    await expect(run("DELETE FROM initiative_candidates WHERE id = 'c1'")).rejects.toThrow(
      /FOREIGN KEY/,
    );
  });

  test("a user story that is partial or blank", async () => {
    await expect(initiative("i1", { user_story_persona: "経理担当" })).rejects.toThrow(
      /initiatives_user_story_check/,
    );
    await expect(
      initiative("i2", { user_story_persona: "a", user_story_job: "b", user_story_change: " " }),
    ).rejects.toThrow(/initiatives_not_blank_check/);
  });

  test("a key result without an objective, but allows an objective alone", async () => {
    await expect(initiative("i1", { key_result: "操作を減らす" })).rejects.toThrow(
      /initiatives_alignment_check/,
    );
    await initiative("i2", { objective: "時間を減らす" });
  });

  test("a partial measurement, an unknown status and a negative count", async () => {
    await expect(initiative("i1", { measure_event: "invoice_approved" })).rejects.toThrow(
      /initiatives_measure_check/,
    );
    await expect(initiative("i2", { status: "done" })).rejects.toThrow(/initiatives_status_check/);
    await expect(initiative("i3", { baseline_settings: -1 })).rejects.toThrow(
      /initiatives_baseline_check/,
    );
  });

  test("RICE values out of range, negative counts, and an approach that is not a way to solve it", async () => {
    await initiative("i1");
    await expect(candidate("c1", "i1", { impact: 4 })).rejects.toThrow(
      /initiative_candidates_rice_check/,
    );
    await expect(candidate("c2", "i1", { confidence: 0 })).rejects.toThrow(/rice_check/);
    await expect(candidate("c3", "i1", { confidence: 1.5 })).rejects.toThrow(/rice_check/);
    await expect(candidate("c4", "i1", { effort: 0 })).rejects.toThrow(/rice_check/);
    await expect(candidate("c5", "i1", { reach: -1 })).rejects.toThrow(/rice_check/);
    await expect(candidate("c6", "i1", { operations: -1 })).rejects.toThrow(/counts_check/);
    await expect(candidate("c7", "i1", { approach: "none" })).rejects.toThrow(/approach_check/);
    await expect(candidate("c8", "i1", { reuses: " " })).rejects.toThrow(/not_blank_check/);
    await candidate("c9", "i1", { impact: 0.25, confidence: 1 });
  });

  test("text that exists in one language only", async () => {
    await initiative("i0");
    await expect(signal("s1", { quote_en: null })).rejects.toThrow(/NOT NULL/);
    await expect(signal("s2", { quote_en: " " })).rejects.toThrow(/signals_not_blank_check/);
    await expect(initiative("i1", { title_en: "" })).rejects.toThrow(/initiatives_not_blank_check/);
    const story = { user_story_persona: "a", user_story_job: "b", user_story_change: "c" };
    await expect(initiative("i2", { ...story, user_story_job_en: null })).rejects.toThrow(
      /initiatives_user_story_check/,
    );
    await expect(initiative("i3", { ...story, user_story_change_ja: null })).rejects.toThrow(
      /initiatives_user_story_check/,
    );
    await expect(
      initiative("i4", { objective_ja: "時間を減らす", objective_en: null }),
    ).rejects.toThrow(/initiatives_alignment_check/);
    await expect(
      initiative("i5", { objective: "o", key_result_ja: "k", key_result_en: null }),
    ).rejects.toThrow(/initiatives_alignment_check/);
    await expect(
      initiative("i6", {
        measure_event: "e",
        measure_threshold_ja: "t",
        measure_threshold_en: null,
      }),
    ).rejects.toThrow(/initiatives_measure_check/);
    await expect(initiative("i7", { measure_threshold: "t" })).rejects.toThrow(
      /initiatives_measure_check/,
    );
    await expect(candidate("c1", "i0", { reuses_en: null, reuses_ja: "x" })).rejects.toThrow(
      /initiative_candidates_reuses_check/,
    );
    await expect(candidate("c2", "i0", { reuses_ja: null, reuses_en: "x" })).rejects.toThrow(
      /initiative_candidates_reuses_check/,
    );
    await expect(candidate("c3", "i0", { summary_en: "" })).rejects.toThrow(/not_blank_check/);
    await candidate("c4", "i0", { reuses_ja: null, reuses_en: null });
  });

  test("a decision that picks another initiative's candidate", async () => {
    await initiative("i1");
    await initiative("i2");
    await candidate("c1", "i1");
    await decision(1, "i1");
    await expect(decision(2, "i2")).rejects.toThrow(/FOREIGN KEY/);
  });

  test("not building with a candidate or dates, and anything else without them", async () => {
    await initiative("i1");
    await candidate("c1", "i1");
    const dontBuild = { conclusion: "dont_build", prompt: null };
    await expect(
      decision(1, "i1", { ...dontBuild, scheduled_on: null, judged_on: null }),
    ).rejects.toThrow(/dont_build_check/);
    await expect(decision(2, "i1", { ...dontBuild, candidate_id: null })).rejects.toThrow(
      /dont_build_check/,
    );
    await expect(
      decision(3, "i1", { ...dontBuild, candidate_id: null, scheduled_on: null }),
    ).rejects.toThrow(/dont_build_check/);
    await expect(decision(4, "i1", { candidate_id: null })).rejects.toThrow(/dont_build_check/);
    await expect(decision(5, "i1", { scheduled_on: null })).rejects.toThrow(/dont_build_check/);
    await expect(decision(6, "i1", { judged_on: null })).rejects.toThrow(/dont_build_check/);
    await decision(7, "i1", {
      ...dontBuild,
      candidate_id: null,
      scheduled_on: null,
      judged_on: null,
    });
  });

  test("a decision to build without a prompt, or with a blank reason", async () => {
    await initiative("i1");
    await candidate("c1", "i1");
    await expect(decision(1, "i1", { prompt: null })).rejects.toThrow(/prompt_check/);
    await expect(decision(2, "i1", { prompt: " " })).rejects.toThrow(/not_blank_check/);
    await expect(decision(3, "i1", { reason: "" })).rejects.toThrow(/not_blank_check/);
    await expect(decision(4, "i1", { conclusion: "ship" })).rejects.toThrow(/conclusion_check/);
  });

  test("a date in the wrong form, and judging before the schedule", async () => {
    await initiative("i1");
    await candidate("c1", "i1");
    await expect(decision(1, "i1", { scheduled_on: "2026/12/19" })).rejects.toThrow(/dates_check/);
    await expect(decision(2, "i1", { judged_on: "2027-1-16" })).rejects.toThrow(/dates_check/);
    await expect(decision(3, "i1", { judged_on: "2026-12-18" })).rejects.toThrow(/dates_check/);
    await decision(4, "i1", { judged_on: "2026-12-19" });
  });

  test("a second decision with the same number", async () => {
    await initiative("i1");
    await candidate("c1", "i1");
    await decision(1, "i1");
    await expect(decision(1, "i1")).rejects.toThrow(
      /UNIQUE constraint failed: initiative_decisions\.number/,
    );
  });
});

describe("the database rejects, for results and API keys", () => {
  const result = (id: string, over: Record<string, string | number | null> = {}) =>
    insertRow(db, "decision_results", {
      id,
      decision_number: 1,
      workspace: "acme",
      outcome: "completed",
      reported_at: at,
      ...over,
    });

  test("a result for a decision that does not exist, and an unknown outcome", async () => {
    await expect(result("r1")).rejects.toThrow(/FOREIGN KEY/);
    await initiative("i1");
    await candidate("c1", "i1");
    await decision(1, "i1");
    await expect(result("r2", { outcome: "done" })).rejects.toThrow(/outcome_check/);
    await result("r3");
  });

  test("a reason that does not match the outcome, a blank one, and a negative cost", async () => {
    await initiative("i1");
    await candidate("c1", "i1");
    await decision(1, "i1");
    await expect(result("r1", { abandoned_reason: "x" })).rejects.toThrow(/abandoned_check/);
    await expect(result("r2", { outcome: "abandoned" })).rejects.toThrow(/abandoned_check/);
    await expect(result("r3", { outcome: "abandoned", abandoned_reason: " " })).rejects.toThrow(
      /abandoned_check/,
    );
    await expect(result("r4", { cost_usd: -1 })).rejects.toThrow(/cost_check/);
    await expect(result("r5", { workspace: " " })).rejects.toThrow(/not_blank_check/);
    await result("r6", { outcome: "abandoned", abandoned_reason: "x", cost_usd: 0 });
  });

  test("a blank workspace, and a second row for the same key", async () => {
    const key = (hash: string, workspace: string) =>
      insertRow(db, "mcp_api_keys", { key_hash: hash, workspace, created_at: at });
    await expect(key("h1", " ")).rejects.toThrow(/mcp_api_keys_not_blank_check/);
    await key("h2", "acme");
    await key("h3", "acme");
    await expect(key("h2", "other")).rejects.toThrow(/UNIQUE constraint failed: mcp_api_keys\./);
  });
});

describe("seed migrations", () => {
  const seedFiles = readdirSync(join(import.meta.dir, "../../../packages/db/migrations"))
    .filter(isSeedMigration)
    .sort();

  test("there is at least one", () => {
    expect(seedFiles).toContain("0002_seed_demo.sql");
  });

  test("the schema alone has no rows", async () => {
    expect(await rows("SELECT id FROM initiatives")).toEqual([]);
    expect(await rows("SELECT id FROM signals")).toEqual([]);
  });

  test("all apply, in order, on top of the schema with foreign keys on", async () => {
    // Throws if any statement is rejected, by a check, a key or a unique index.
    const seeded = createTestDatabase({ seed: true });
    const count = async (table: string) =>
      (
        (await seeded.prepare(`SELECT count(*) AS n FROM ${table}`).all()) as {
          results: { n: number }[];
        }
      ).results[0]?.n;
    expect(await count("initiatives")).toBeGreaterThanOrEqual(3);
    expect(await count("signals")).toBeGreaterThanOrEqual(6);
  });

  test("an initiative is agreed or in re-review if and only if it has a decision", async () => {
    // The one rule the database cannot enforce (physical-design.md section 7).
    const seeded = createTestDatabase({ seed: true });
    const { results } = (await seeded
      .prepare(
        `SELECT i.id, i.status, count(d.number) AS decisions
         FROM initiatives i LEFT JOIN initiative_decisions d ON d.initiative_id = i.id
         GROUP BY i.id`,
      )
      .all()) as { results: { id: string; status: string; decisions: number }[] };
    expect(results.length).toBeGreaterThan(0);
    for (const row of results) {
      const decided = row.status === "agreed" || row.status === "re_review";
      expect({ id: row.id, hasDecision: row.decisions > 0 }).toEqual({
        id: row.id,
        hasDecision: decided,
      });
    }
  });
});
