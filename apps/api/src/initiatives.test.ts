// The signals and initiatives routes, and the "add a decision" use case, on the real migrations.
// The test database has no demo data: each test creates the rows it needs.
import { beforeEach, describe, expect, test } from "bun:test";
import {
  type InitiativeDecision,
  type InitiativeDetail,
  type InitiativeSummary,
  newInitiativeDecisionSchema,
  type Signal,
} from "@kfc/shared";
import { app, type Bindings } from "./app.ts";
import { createDatabase } from "./env.ts";
import { decide } from "./initiatives/decide.ts";
import { addDecision, nextDecisionNumber } from "./initiatives/queries.ts";
import { createTestDatabase, insertRow } from "./test-support.ts";

let env: Bindings;
beforeEach(() => {
  env = { DB: createTestDatabase(), DEMO_RESET_ENABLED: "true" };
});

type Row = Record<string, string | number | null>;
const at = 1796094000000;
const day = 86_400_000;

const addInitiative = (id: string, over: Row = {}) =>
  insertRow(env.DB, "initiatives", {
    id,
    title: `施策 ${id}`,
    problem: "操作が多い",
    status: "in_review",
    user_story_persona: "経理担当",
    user_story_job: "請求の承認",
    user_story_change: "画面を行き来せず承認できる",
    objective: "請求処理の時間を減らす",
    key_result: "操作を 7 回から 3 回にする",
    measure_event: "invoice_approved",
    measure_threshold: "操作回数の中央値が 3 回以下",
    baseline_nav_entries: 5,
    baseline_concepts: 12,
    baseline_settings: 9,
    baseline_operations: 7,
    created_at: at,
    ...over,
  });

const addCandidate = (id: string, initiativeId: string, over: Row = {}) =>
  insertRow(env.DB, "initiative_candidates", {
    id,
    initiative_id: initiativeId,
    approach: "extend",
    title: `案 ${id}`,
    summary: "何をするか",
    reach: 120,
    impact: 2,
    confidence: 0.8,
    effort: 2,
    nav_entries: 5,
    concepts: 12,
    settings: 9,
    operations: 2,
    reuses: "請求の詳細画面",
    ...over,
  });

const addSignal = (id: string, over: Row = {}) =>
  insertRow(env.DB, "signals", {
    id,
    kind: "inquiry",
    quote: `声 ${id}\n二行目`,
    source_location: `demo:${id}`,
    source_position: "3 件目",
    fetched_at: at,
    ...over,
  });

const link = (signalId: string, initiativeId: string) =>
  insertRow(env.DB, "evidence", {
    id: `${signalId}-${initiativeId}`,
    signal_id: signalId,
    initiative_id: initiativeId,
    created_at: at,
  });

// An initiative that passes the Gate: a story, goals, two candidates (96.0 and 32.0), one signal.
const addAgreeable = async (id: string, over: Row = {}) => {
  await addInitiative(id, over);
  await addCandidate(`${id}-extend`, id);
  await addCandidate(`${id}-add`, id, { approach: "add", effort: 6, operations: 4, reuses: null });
  await addSignal(`${id}-signal`);
  await link(`${id}-signal`, id);
};

const get = async <T>(path: string): Promise<{ status: number; body: T }> => {
  const res = await app.request(path, {}, env);
  return { status: res.status, body: (await res.json()) as T };
};
const post = async (path: string, body: unknown) => {
  const res = await app.request(
    path,
    { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) },
    env,
  );
  return { status: res.status, body: (await res.json()) as Record<string, unknown> };
};
const decideOn = (id: string, body: unknown) => post(`/api/initiatives/${id}/decisions`, body);

const adopt = {
  choice: "adopt",
  candidateId: "a-extend",
  scheduledOn: "2026-12-19",
  judgedOn: "2027-01-16",
  reason: "いちばん点数が高く、既存の画面で足りる",
  decidedBy: "taiki",
  locale: "ja",
};
const dontBuild = {
  choice: "dont_build",
  reason: "効果が見えない",
  decidedBy: "taiki",
  locale: "ja",
};

const detail = async (id: string) =>
  (await get<{ initiative: InitiativeDetail }>(`/api/initiatives/${id}`)).body.initiative;
const decisionRows = async () =>
  (
    (await env.DB.prepare(
      "SELECT number, initiative_id, prompt FROM initiative_decisions ORDER BY number",
    ).all()) as {
      results: { number: number; initiative_id: string; prompt: string | null }[];
    }
  ).results;

describe("GET /api/signals", () => {
  test("lists the newest first, with the initiatives each is evidence for", async () => {
    await addInitiative("a");
    await addInitiative("b");
    await addSignal("old", { fetched_at: at - day });
    await addSignal("new", { fetched_at: at });
    await addSignal("orphan", { fetched_at: at - 2 * day });
    await link("old", "a");
    await link("old", "b");
    await link("new", "b");

    const { status, body } = await get<{ signals: Signal[] }>("/api/signals");
    expect(status).toBe(200);
    expect(body.signals.map((signal) => [signal.id, signal.initiativeIds])).toEqual([
      ["new", ["b"]],
      ["old", ["a", "b"]],
      ["orphan", []],
    ]);
    expect(body.signals[0]).toMatchObject({
      kind: "inquiry",
      quote: "声 new\n二行目",
      source: { location: "demo:new", position: "3 件目", fetchedAt: new Date(at).toISOString() },
    });
  });

  test("is empty when there is nothing", async () => {
    expect((await get("/api/signals")).body).toEqual({ signals: [] });
  });
});

describe("GET /api/initiatives", () => {
  const ids = async () =>
    (await get<{ initiatives: InitiativeSummary[] }>("/api/initiatives")).body.initiatives.map(
      (initiative) => initiative.id,
    );

  test("puts the undecided by best score, then the agreed by newest decision", async () => {
    await addInitiative("low", { status: "proposed" });
    await addCandidate("low-1", "low", { effort: 8 });
    await addInitiative("high");
    await addCandidate("high-1", "high", { effort: 1 });
    await addInitiative("none", { status: "proposed" });
    await addInitiative("old-agreed", { status: "agreed" });
    await addCandidate("old-1", "old-agreed", { effort: 1 });
    await addInitiative("new-agreed", { status: "agreed" });
    await addCandidate("new-1", "new-agreed", { effort: 8 });
    const decision = (number: number, initiativeId: string, candidateId: string) =>
      insertRow(env.DB, "initiative_decisions", {
        number,
        initiative_id: initiativeId,
        candidate_id: candidateId,
        conclusion: "reuse",
        reason: "理由",
        scheduled_on: "2026-12-19",
        judged_on: "2027-01-16",
        decided_by: "taiki",
        decided_at: at,
        prompt: "プロンプト",
      });
    await decision(2, "old-agreed", "old-1");
    await decision(5, "new-agreed", "new-1");

    expect(await ids()).toEqual(["high", "low", "none", "new-agreed", "old-agreed"]);
  });

  test("computes the score, evidence count, Gate and current decision on every read", async () => {
    await addAgreeable("a");
    await addInitiative("empty", {
      user_story_persona: null,
      user_story_job: null,
      user_story_change: null,
    });
    const { initiatives } = (await get<{ initiatives: InitiativeSummary[] }>("/api/initiatives"))
      .body;
    const a = initiatives.find((initiative) => initiative.id === "a");
    expect(a).toMatchObject({
      title: "施策 a",
      status: "in_review",
      evidenceCount: 1,
      decisionId: null,
      gate: { userStory: true, alignment: true, reuse: true, evidence: true },
    });
    expect(a?.score).toBeCloseTo(96);
    expect(initiatives.find((initiative) => initiative.id === "empty")).toMatchObject({
      score: null,
      evidenceCount: 0,
      gate: { userStory: false, alignment: true, reuse: false, evidence: false },
    });
  });
});

describe("GET /api/initiatives/{id}", () => {
  test("returns the candidates best first, the evidence and the Gate", async () => {
    await addAgreeable("a");
    await addInitiative("b");
    await link("a-signal", "b");
    const initiative = await detail("a");
    expect(initiative.candidates.map((candidate) => candidate.id)).toEqual(["a-extend", "a-add"]);
    expect(initiative.candidates[0]).toMatchObject({
      approach: "extend",
      rice: { reach: 120, impact: 2, confidence: 0.8, effort: 2 },
      planned: { navEntries: 5, concepts: 12, settings: 9, operations: 2 },
      reuses: "請求の詳細画面",
    });
    expect(initiative.candidates[0]?.score).toBeCloseTo(96);
    expect(initiative.candidates[1]?.score).toBeCloseTo(32);
    expect(initiative.evidence.map((signal) => signal.id)).toEqual(["a-signal"]);
    expect(initiative.evidence[0]?.initiativeIds).toEqual(["a", "b"]);
    expect(initiative).toMatchObject({
      userStory: { persona: "経理担当", job: "請求の承認", change: "画面を行き来せず承認できる" },
      measurement: { event: "invoice_approved", threshold: "操作回数の中央値が 3 回以下" },
      baseline: { navEntries: 5, concepts: 12, settings: 9, operations: 7 },
      decision: null,
      decisionId: null,
    });
  });

  test("answers 404 for an unknown initiative", async () => {
    const { status, body } = await get("/api/initiatives/nope");
    expect(status).toBe(404);
    expect(body).toEqual({ error: "initiative_not_found" });
  });
});

describe("POST /api/initiatives/{id}/decisions", () => {
  test("adopting an extend candidate: reuse, the prompt is stored, the initiative is agreed", async () => {
    await addAgreeable("a");
    const { status, body } = await decideOn("a", adopt);
    expect(status).toBe(201);
    const decision = body["decision"] as InitiativeDecision;
    expect(decision).toMatchObject({
      id: "LB-1",
      initiativeId: "a",
      conclusion: "reuse",
      candidateId: "a-extend",
      scheduledOn: "2026-12-19",
      judgedOn: "2027-01-16",
      decidedBy: "taiki",
    });
    expect(decision.prompt).toContain("# [LB-1] 案 a-extend");
    expect(decision.prompt).toContain("「声 a-signal\n二行目」");
    expect(decision.prompt).toContain("- [選んだ案] 案 a-extend(既存を拡張する): 96.0");
    expect(decision.prompt).toContain("- 案 a-add(新しく追加する): 32.0");

    const initiative = await detail("a");
    expect(initiative.status).toBe("agreed");
    expect(initiative.decisionId).toBe("LB-1");
    expect(initiative.decision).toEqual(decision);
    expect((await decisionRows())[0]?.prompt).toBe(decision.prompt);
  });

  test("the conclusion comes from the choice and the approach, never from the client", async () => {
    await addAgreeable("a");
    await addCandidate("a-replace", "a", { approach: "replace", effort: 3 });
    const conclusion = async (body: unknown) =>
      ((await decideOn("a", body)).body["decision"] as InitiativeDecision).conclusion;
    expect(await conclusion({ ...adopt, candidateId: "a-add" })).toBe("build");
    expect(await conclusion({ ...adopt, candidateId: "a-replace" })).toBe("merge");
    expect(await conclusion({ ...adopt, choice: "trial" })).toBe("trial");
    expect((await decideOn("a", { ...adopt, conclusion: "build" })).status).toBe(400);
  });

  test("not building adds a decision without a candidate, dates or prompt, even with no measurement", async () => {
    await addAgreeable("a", { measure_event: null, measure_threshold: null });
    const { status, body } = await decideOn("a", dontBuild);
    expect(status).toBe(201);
    expect(body["decision"]).toMatchObject({
      id: "LB-1",
      conclusion: "dont_build",
      candidateId: null,
      scheduledOn: null,
      judgedOn: null,
      prompt: null,
    });
    expect((await detail("a")).status).toBe("agreed");
  });

  test("everything except not building needs a measurement, and adds nothing without one", async () => {
    await addAgreeable("a", { measure_event: null, measure_threshold: null, status: "proposed" });
    for (const choice of ["adopt", "trial"]) {
      const { status, body } = await decideOn("a", { ...adopt, choice });
      expect([status, body]).toEqual([400, { error: "measurement_required" }]);
    }
    expect(await decisionRows()).toEqual([]);
    expect((await detail("a")).status).toBe("proposed");
  });

  test.each([
    ["userStory", { user_story_persona: null, user_story_job: null, user_story_change: null }],
    ["alignment", { key_result: null }],
  ])("a missing %s check answers 409 with the Gate and adds nothing", async (check, over) => {
    await addAgreeable("a", { ...over, status: "proposed" });
    for (const body of [adopt, dontBuild]) {
      const res = await decideOn("a", body);
      expect(res.status).toBe(409);
      expect(res.body["error"]).toBe("gate_not_passed");
      expect(res.body["gate"]).toMatchObject({ [check]: false });
    }
    expect(await decisionRows()).toEqual([]);
    expect((await detail("a")).status).toBe("proposed");
  });

  test("an initiative without candidates or evidence fails the Gate on those checks", async () => {
    await addInitiative("bare", { status: "proposed" });
    const res = await decideOn("bare", dontBuild);
    expect(res.status).toBe(409);
    expect(res.body["gate"]).toEqual({
      userStory: true,
      alignment: true,
      reuse: false,
      evidence: false,
    });
    expect(await decisionRows()).toEqual([]);
  });

  test("another initiative's candidate is invalid_decision, and adds nothing", async () => {
    await addAgreeable("a");
    await addAgreeable("b");
    const res = await decideOn("a", { ...adopt, candidateId: "b-extend" });
    expect([res.status, res.body["error"]]).toEqual([400, "invalid_decision"]);
    expect(await decisionRows()).toEqual([]);
  });

  test("an unknown initiative is 404", async () => {
    const res = await decideOn("nope", dontBuild);
    expect([res.status, res.body]).toEqual([404, { error: "initiative_not_found" }]);
  });

  test("a body that does not fit is invalid_decision", async () => {
    await addAgreeable("a");
    for (const body of [
      { ...adopt, judgedOn: "2026-12-01" },
      { ...adopt, scheduledOn: "tomorrow" },
      { ...adopt, reason: " " },
      { choice: "dont_build", reason: "r", decidedBy: "d", locale: "ja", candidateId: "a-extend" },
      { choice: "maybe" },
    ]) {
      const res = await decideOn("a", body);
      expect([res.status, res.body["error"]]).toEqual([400, "invalid_decision"]);
    }
    expect(await decisionRows()).toEqual([]);
  });

  test("deciding again keeps the old row and makes the new one current", async () => {
    await addAgreeable("a");
    const first = (await decideOn("a", adopt)).body["decision"] as InitiativeDecision;
    const second = (await decideOn("a", { ...adopt, choice: "trial", candidateId: "a-add" })).body[
      "decision"
    ] as InitiativeDecision;
    expect([first.id, second.id]).toEqual(["LB-1", "LB-2"]);

    expect((await decisionRows()).map((row) => row.number)).toEqual([1, 2]);
    expect((await decisionRows())[0]?.prompt).toBe(first.prompt);
    const initiative = await detail("a");
    expect(initiative.decision).toEqual(second);
    expect(initiative.decisionId).toBe("LB-2");
    expect(initiative.status).toBe("agreed");
  });

  test("numbers run across all initiatives", async () => {
    await addAgreeable("a");
    await addAgreeable("b");
    await decideOn("a", adopt);
    const second = (await decideOn("b", { ...adopt, candidateId: "b-extend" })).body[
      "decision"
    ] as InitiativeDecision;
    expect(second.id).toBe("LB-2");
  });

  test("status and decisions never disagree, whatever was tried", async () => {
    await addAgreeable("ok");
    await addAgreeable("gate", { key_result: null });
    await addAgreeable("nomeasure", { measure_event: null, measure_threshold: null });
    await addAgreeable("redone");
    await decideOn("ok", adopt);
    await decideOn("gate", { ...adopt, candidateId: "gate-extend" });
    await decideOn("nomeasure", { ...adopt, candidateId: "nomeasure-extend" });
    await decideOn("redone", { ...adopt, candidateId: "redone-extend" });
    await decideOn("redone", { ...dontBuild });
    await decideOn("ok", { ...adopt, candidateId: "nope" });

    const { initiatives } = (await get<{ initiatives: InitiativeSummary[] }>("/api/initiatives"))
      .body;
    expect(initiatives).toHaveLength(4);
    for (const initiative of initiatives) {
      expect([initiative.id, initiative.status === "agreed"]).toEqual([
        initiative.id,
        initiative.decisionId !== null,
      ]);
    }
  });

  test("two decisions at once: one wins, the other is decision_conflict and changes nothing", async () => {
    await addAgreeable("a");
    await addAgreeable("b");
    const results = await Promise.all([
      decideOn("a", adopt),
      decideOn("b", { ...adopt, candidateId: "b-extend" }),
    ]);
    expect(results.map((result) => result.status).sort()).toEqual([201, 409]);
    const loser = results.find((result) => result.status === 409);
    expect(loser?.body).toEqual({ error: "decision_conflict" });
    const rows = await decisionRows();
    expect(rows).toHaveLength(1);
    const winner = results.find((result) => result.status === 201);
    expect(winner?.body).toMatchObject({ decision: { initiativeId: rows[0]?.initiative_id } });
    const loserId = rows[0]?.initiative_id === "a" ? "b" : "a";
    expect((await detail(loserId)).status).toBe("in_review");
  });
});

describe("locale", () => {
  const read = async (locale: string) => {
    const query = `?locale=${locale}`;
    return {
      signals: (await get<{ signals: Signal[] }>(`/api/signals${query}`)).body.signals,
      initiatives: (await get<{ initiatives: InitiativeSummary[] }>(`/api/initiatives${query}`))
        .body.initiatives,
      detail: (await get<{ initiative: InitiativeDetail }>(`/api/initiatives/a${query}`)).body
        .initiative,
    };
  };

  test("returns the language asked for, ja by default, and nothing else changes", async () => {
    await addAgreeable("a");
    await addInitiative("b", { status: "proposed" });
    await addSignal("a-signal-2");
    await link("a-signal-2", "a");

    const ja = await read("ja");
    const en = await read("en");
    expect(await get(`/api/initiatives/a`)).toEqual({
      status: 200,
      body: { initiative: ja.detail },
    });

    expect(ja.detail.title).toBe("施策 a");
    expect(en.detail.title).toBe("EN 施策 a");
    expect(en.detail.problem).toBe("EN 操作が多い");
    expect(en.detail.userStory?.persona).toBe("EN 経理担当");
    expect(en.detail.objective).toBe("EN 請求処理の時間を減らす");
    expect(en.detail.keyResult).toBe("EN 操作を 7 回から 3 回にする");
    expect(en.detail.measurement).toEqual({
      event: "invoice_approved",
      threshold: "EN 操作回数の中央値が 3 回以下",
    });
    expect(en.detail.candidates[0]).toMatchObject({
      title: "EN 案 a-extend",
      reuses: "EN 請求の詳細画面",
    });
    expect(en.detail.candidates[1]?.reuses).toBeNull();
    expect(en.detail.evidence.map((s) => s.quote)).toContain("EN 声 a-signal\n二行目");
    expect(en.signals.map((s) => s.quote)).toContain("EN 声 a-signal\n二行目");
    expect(en.initiatives.find((i) => i.id === "a")?.title).toBe("EN 施策 a");

    const neutral = (items: InitiativeSummary[]) =>
      items.map(({ title: _title, problem: _problem, ...rest }) => rest);
    expect(neutral(en.initiatives)).toEqual(neutral(ja.initiatives));
    expect(en.initiatives.map((i) => i.id)).toEqual(ja.initiatives.map((i) => i.id));
    expect(en.detail.gate).toEqual(ja.detail.gate);
    expect(en.detail.candidates.map((c) => [c.id, c.score])).toEqual(
      ja.detail.candidates.map((c) => [c.id, c.score]),
    );
    expect(en.signals.map((s) => [s.id, s.source])).toEqual(
      ja.signals.map((s) => [s.id, s.source]),
    );
  });

  test("rejects a locale that is not ja or en", async () => {
    expect((await get("/api/initiatives?locale=fr")).status).toBe(400);
  });

  test("an English decision stores a prompt in the English template with the English data", async () => {
    await addAgreeable("a");
    const { body } = await decideOn("a", { ...adopt, locale: "en", reason: "ホームの理由" });
    const prompt = (body["decision"] as InitiativeDecision).prompt ?? "";
    expect(prompt).toContain("## Decision");
    expect(prompt).toContain("# [LB-1] EN 案 a-extend");
    expect(prompt).toContain('"EN 声 a-signal\n二行目"');
    expect(prompt).toContain("- Whose: EN 経理担当");
    expect(prompt).toContain("- Objective: EN 請求処理の時間を減らす");
    expect(prompt).toContain("- Reason: ホームの理由");
    expect(prompt).not.toContain("## 決定");
    expect(prompt).not.toContain("- 誰の");
  });
});

describe("the demo seed through the API", () => {
  beforeEach(() => {
    env = { DB: createTestDatabase({ seed: true }), DEMO_RESET_ENABLED: "true" };
  });

  test("shows the Gate states of the demo, then the agreed initiatives, newest first", async () => {
    const { initiatives } = (await get<{ initiatives: InitiativeSummary[] }>("/api/initiatives"))
      .body;
    expect(initiatives.map((i) => [i.id, i.status, i.decisionId])).toEqual([
      ["instant-ai-answer", "in_review", null],
      ["transfer-handoff-memo", "proposed", null],
      ["call-notes-automation", "proposed", null],
      ["callback-scheduling", "agreed", "LB-4"],
      ["call-recap", "agreed", "LB-3"],
      ["notes-page", "agreed", "LB-2"],
      ["claim-status-lookup", "agreed", "LB-1"],
    ]);
    expect(initiatives.map((i) => i.score)).toEqual([480, 300, null, 80, 540, 20, 320]);
    expect(initiatives.map((i) => i.gate)).toEqual([
      { userStory: true, alignment: true, reuse: true, evidence: true },
      { userStory: true, alignment: false, reuse: true, evidence: true },
      { userStory: true, alignment: true, reuse: false, evidence: false },
      { userStory: true, alignment: true, reuse: true, evidence: true },
      { userStory: true, alignment: true, reuse: true, evidence: true },
      { userStory: true, alignment: true, reuse: true, evidence: true },
      { userStory: true, alignment: true, reuse: true, evidence: true },
    ]);
    expect((await get<{ signals: Signal[] }>("/api/signals")).body.signals).toHaveLength(16);
  });

  test("the seed has natural text in both languages, with the same scores and order", async () => {
    const en = (await get<{ initiatives: InitiativeSummary[] }>("/api/initiatives?locale=en")).body
      .initiatives;
    const ja = (await get<{ initiatives: InitiativeSummary[] }>("/api/initiatives")).body
      .initiatives;
    expect(en.map((i) => i.title)).toEqual([
      "Instant AI answers",
      "Transfer handoff memo",
      "Automated after-call notes",
      "Callback scheduling",
      "Call recap",
      "Notes page",
      "Claim status on the spot",
    ]);
    expect(ja.map((i) => i.title)).toEqual([
      "AI がその場で回答",
      "転送の引き継ぎメモ",
      "通話後の記録の自動化",
      "通話の予約",
      "コールリキャップ",
      "メモのページ",
      "請求状況をその場で確認",
    ]);
    expect(en.map((i) => [i.id, i.score, i.gate])).toEqual(ja.map((i) => [i.id, i.score, i.gate]));
    const signals = (await get<{ signals: Signal[] }>("/api/signals?locale=en")).body.signals;
    expect(signals).toHaveLength(16);
    expect(signals.every((s) => !/[ぁ-んァ-ヶ一-龠]/.test(s.quote))).toBe(true);
    const detail = (
      await get<{ initiative: InitiativeDetail }>("/api/initiatives/instant-ai-answer?locale=en")
    ).body.initiative;
    expect(detail.candidates[0]?.title).toBe("Show the answer in the call screen we already have");
  });

  test("instant-ai-answer has the three candidates of the pitch, 480, 144 and 120", async () => {
    const initiative = await detail("instant-ai-answer");
    expect(initiative.candidates.map((c) => c.score)).toEqual([480, 144, 120]);
    expect(initiative.evidenceCount).toBe(3);
    expect(initiative.baseline).toEqual({
      navEntries: 5,
      concepts: 12,
      settings: 9,
      operations: 7,
    });
  });

  test("the agreed initiative has the prompt of its decision, with its id", async () => {
    const initiative = await detail("claim-status-lookup");
    expect(initiative.decision).toMatchObject({
      id: "LB-1",
      conclusion: "reuse",
      candidateId: "claim-status-lookup-extend",
    });
    const prompt = initiative.decision?.prompt ?? "";
    expect(prompt).toStartWith("# [LB-1] 通話画面に請求状況を出す\n");
    expect(prompt).toContain("[LB-1] を付ける");
    expect(prompt).not.toContain("{{id}}");
    expect(prompt.match(/^- 「/gm)).toHaveLength(2);
  });

  // The pitch: the notes page the operators asked for is not built; Call recap is, on the call
  // screen; callback scheduling is tried small.
  test("the notes page is not built, Call recap reuses the call screen, scheduling is a trial", async () => {
    const decisionOf = async (id: string) => (await detail(id)).decision;
    expect(await decisionOf("notes-page")).toMatchObject({
      id: "LB-2",
      conclusion: "dont_build",
      candidateId: null,
      prompt: null,
    });
    const recap = await decisionOf("call-recap");
    expect(recap).toMatchObject({
      id: "LB-3",
      conclusion: "reuse",
      candidateId: "call-recap-extend",
    });
    expect(recap?.prompt).toStartWith("# [LB-3] 前回の通話のまとめを、既存の通話画面に出す\n");
    expect(recap?.prompt).toContain("[LB-3] を付ける");
    expect(recap?.prompt).not.toContain("{{id}}");
    expect(recap?.prompt?.match(/^- 「/gm)).toHaveLength(4);
    const scheduling = await decisionOf("callback-scheduling");
    expect(scheduling).toMatchObject({
      id: "LB-4",
      conclusion: "trial",
      scheduledOn: "2026-12-07",
      judgedOn: "2026-12-21",
    });
    expect(scheduling?.prompt).toStartWith("# [LB-4] ");
  });

  test("agreeing on instant-ai-answer puts three quotes and [LB-5] in the prompt", async () => {
    const candidateId = (await detail("instant-ai-answer")).candidates[0]?.id;
    const res = await decideOn("instant-ai-answer", { ...adopt, candidateId });
    const prompt = (res.body["decision"] as InitiativeDecision).prompt ?? "";
    expect(res.status).toBe(201);
    expect(prompt.match(/^- 「/gm)).toHaveLength(3);
    expect(prompt).toContain("[LB-5]");
    expect((await decideOn("transfer-handoff-memo", { ...dontBuild })).status).toBe(409);
  });

  test("a reset keeps the seeded decisions and deletes the ones made in the demo", async () => {
    const extend = { ...adopt, candidateId: "claim-status-lookup-extend" };
    expect((await decideOn("claim-status-lookup", { ...dontBuild })).status).toBe(201);
    const candidateId = (await detail("instant-ai-answer")).candidates[0]?.id;
    expect((await decideOn("instant-ai-answer", { ...adopt, candidateId })).status).toBe(201);

    const res = await post("/api/demo/reset", undefined);
    expect([res.status, res.body]).toEqual([200, { deletedDecisions: 2 }]);
    const seeded = await detail("claim-status-lookup");
    expect([seeded.status, seeded.decisionId]).toEqual(["agreed", "LB-1"]);
    const recap = await detail("call-recap");
    expect([recap.status, recap.decisionId]).toEqual(["agreed", "LB-3"]);
    expect((await detail("instant-ai-answer")).status).toBe("in_review");
    const next = await decideOn("claim-status-lookup", extend);
    expect((next.body["decision"] as InitiativeDecision).id).toBe("LB-7");
  });
});

describe("POST /api/demo/reset", () => {
  const reset = async () => post("/api/demo/reset", undefined);

  test("deletes every decision and puts the decided initiatives back to in_review", async () => {
    await addAgreeable("a");
    await addAgreeable("b");
    await addAgreeable("untouched", { status: "proposed" });
    await decideOn("a", adopt);
    await decideOn("b", { ...adopt, candidateId: "b-extend" });
    expect((await detail("a")).status).toBe("agreed");

    const res = await reset();
    expect([res.status, res.body]).toEqual([200, { deletedDecisions: 2 }]);
    expect(await decisionRows()).toEqual([]);
    const a = await detail("a");
    expect([a.status, a.decision, a.decisionId]).toEqual(["in_review", null, null]);
    expect((await detail("b")).status).toBe("in_review");
    expect((await detail("untouched")).status).toBe("proposed");
  });

  // LB-<number> is written in pull request titles and held by MCP clients. A deleted number must
  // not come to mean another decision.
  test("never gives a deleted number to a later decision", async () => {
    const idOf = async (initiative: string) =>
      ((await decideOn(initiative, adopt)).body["decision"] as InitiativeDecision).id;
    await addAgreeable("a");
    expect([await idOf("a"), await idOf("a")]).toEqual(["LB-1", "LB-2"]);

    await reset();
    expect(await idOf("a")).toBe("LB-3");

    // A reset with nothing to delete, and a second reset, do not bring a number back.
    await reset();
    await reset();
    expect(await idOf("a")).toBe("LB-4");
  });

  test("keeps signals, evidence, initiatives and candidates, and the old decisions table", async () => {
    await addAgreeable("a");
    await insertRow(env.DB, "decisions", {
      id: "d1",
      decided_at: at,
      kind: "built",
      subject: "s",
      reason: "r",
      outcome_ref: "o",
      decided_by: "taiki",
    });
    await decideOn("a", adopt);
    await reset();
    const count = async (table: string) =>
      (
        (await env.DB.prepare(`SELECT count(*) AS n FROM ${table}`).all()) as {
          results: { n: number }[];
        }
      ).results[0]?.n;
    expect(
      await Promise.all(
        ["signals", "evidence", "initiatives", "initiative_candidates", "decisions"].map(count),
      ),
    ).toEqual([1, 1, 1, 2, 1]);
    expect((await detail("a")).title).toBe("施策 a");
  });

  test.each([undefined, "", "false", "TRUE", "1"])(
    "answers 404 and deletes nothing when DEMO_RESET_ENABLED is %p",
    async (value) => {
      await addAgreeable("a");
      await decideOn("a", adopt);
      env = value === undefined ? { DB: env.DB } : { DB: env.DB, DEMO_RESET_ENABLED: value };
      const res = await reset();
      expect([res.status, res.body]).toEqual([404, { error: "demo_reset_disabled" }]);
      expect(await decisionRows()).toHaveLength(1);
      expect((await detail("a")).status).toBe("agreed");
    },
  );

  test("deletes the results and factory runs of the decisions, and keeps the API keys", async () => {
    await addAgreeable("a");
    await decideOn("a", adopt);
    await insertRow(env.DB, "decision_results", {
      id: "r1",
      decision_number: 1,
      workspace: "acme",
      outcome: "completed",
      reported_at: at,
    });
    await insertRow(env.DB, "factory_runs", {
      session_id: "session_1",
      decision_number: 1,
      session_url: "https://claude.ai/code/session_1",
      started_at: at,
    });
    await insertRow(env.DB, "mcp_api_keys", { key_hash: "h1", workspace: "acme", created_at: at });

    const res = await reset();
    expect([res.status, res.body]).toEqual([200, { deletedDecisions: 1 }]);
    const count = async (table: string) =>
      (
        (await env.DB.prepare(`SELECT count(*) AS n FROM ${table}`).all()) as {
          results: { n: number }[];
        }
      ).results[0]?.n;
    expect(
      await Promise.all(["decision_results", "factory_runs", "mcp_api_keys"].map(count)),
    ).toEqual([0, 0, 1]);
  });

  test("deletes nothing and answers 0 when there is nothing to delete", async () => {
    await addAgreeable("a");
    expect((await reset()).body).toEqual({ deletedDecisions: 0 });
    expect((await detail("a")).status).toBe("in_review");
  });
});

describe("decide", () => {
  test("takes the time as an argument and does not need HTTP", async () => {
    await addAgreeable("a");
    const now = new Date("2026-12-04T09:30:00.000Z");
    const result = await decide(
      createDatabase(env.DB),
      "a",
      newInitiativeDecisionSchema.parse(adopt),
      now,
    );
    expect(result).toMatchObject({
      ok: true,
      decision: { id: "LB-1", decidedAt: now.toISOString() },
    });
  });

  test("does not change the initiative when the number is taken", async () => {
    await addAgreeable("a");
    await addAgreeable("b");
    const db = createDatabase(env.DB);
    const added = (id: string) => ({
      id: "LB-1",
      initiativeId: id,
      conclusion: "dont_build" as const,
      candidateId: null,
      reason: "理由",
      scheduledOn: null,
      judgedOn: null,
      decidedBy: "taiki",
      decidedAt: new Date(at).toISOString(),
      prompt: null,
    });
    expect(await addDecision(db, 1, added("a"))).toBe(true);
    expect(await addDecision(db, 1, added("b"))).toBe(false);
    expect((await detail("b")).status).toBe("in_review");
    expect(await decisionRows()).toHaveLength(1);
  });

  test("refuses a number that a reset deleted after it was read", async () => {
    await addAgreeable("a");
    await addAgreeable("b");
    const db = createDatabase(env.DB);
    const decisionFor = (id: string) => ({
      id: "LB-1",
      initiativeId: id,
      conclusion: "dont_build" as const,
      candidateId: null,
      reason: "理由",
      scheduledOn: null,
      judgedOn: null,
      decidedBy: "taiki",
      decidedAt: new Date(at).toISOString(),
      prompt: null,
    });
    // "a" reads its number, then "b" saves the same number and a reset deletes it.
    const number = await nextDecisionNumber(db);
    expect(await addDecision(db, number, decisionFor("b"))).toBe(true);
    await post("/api/demo/reset", undefined);

    // LB-1 was handed out as "b", so it must not come back as "a".
    expect(await addDecision(db, number, decisionFor("a"))).toBe(false);
    expect((await detail("a")).status).toBe("in_review");
    expect(await decisionRows()).toHaveLength(0);
    expect(await nextDecisionNumber(db)).toBe(2);
  });

  // A Worker from before the rule knows nothing of the high-water mark: it deletes decisions
  // without recording them and numbers the next one from the rows that are left. Previews share
  // one database with such Workers, so the database itself keeps the rule.
  describe("against a Worker that predates the rule", () => {
    const oldReset = async () => env.DB.prepare("DELETE FROM initiative_decisions").run();
    const oldInsert = async (number: number) =>
      insertRow(env.DB, "initiative_decisions", {
        number,
        initiative_id: "a",
        conclusion: "dont_build",
        reason: "理由",
        decided_by: "taiki",
        decided_at: at,
      });

    test("does not reuse a number that the old reset deleted", async () => {
      await addAgreeable("a");
      await decideOn("a", adopt);
      await decideOn("a", adopt);
      await oldReset();

      const next = (await decideOn("a", adopt)).body["decision"] as InitiativeDecision;
      expect(next.id).toBe("LB-3");
    });

    test("refuses the old Worker's insert of a deleted number", async () => {
      await addAgreeable("a");
      await decideOn("a", adopt);
      await oldReset();

      await expect(oldInsert(1)).rejects.toThrow("decision number already used");
      expect(await decisionRows()).toHaveLength(0);
      await oldInsert(2);
      expect(await decisionRows()).toHaveLength(1);
    });
  });

  test("does not hide other database errors", async () => {
    const db = createDatabase(env.DB);
    const orphan = {
      id: "LB-1",
      initiativeId: "missing",
      conclusion: "dont_build" as const,
      candidateId: null,
      reason: "理由",
      scheduledOn: null,
      judgedOn: null,
      decidedBy: "taiki",
      decidedAt: new Date(at).toISOString(),
      prompt: null,
    };
    await expect(addDecision(db, 1, orphan)).rejects.toThrow();
  });
});
