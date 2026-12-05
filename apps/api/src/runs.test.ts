// Starting a factory session from the decision screen (ADR 0054), on the real migrations.
import { beforeEach, describe, expect, test } from "bun:test";
import type { FactoryRun, InitiativeDetail } from "@kfc/shared";
import { app, type Bindings } from "./app.ts";
import { createDatabase } from "./env.ts";
import { type FireRoutine, routineFirer } from "./runs/fire.ts";
import { launchRun } from "./runs/launch.ts";
import { toFactoryRuns } from "./runs/runs.ts";
import { createTestDatabase, insertRow } from "./test-support.ts";

let env: Bindings;
beforeEach(() => {
  env = { DB: createTestDatabase() };
});

// The detail route reads the clock, so the runs start now: a run is "running" for 6 hours.
const at = Date.now();
const minute = 60_000;
const hour = 60 * minute;

const addInitiative = async (id: string) => {
  await insertRow(env.DB, "initiatives", {
    id,
    title: `施策 ${id}`,
    problem: "操作が多い",
    status: "agreed",
    baseline_nav_entries: 5,
    baseline_concepts: 12,
    baseline_settings: 9,
    baseline_operations: 7,
    created_at: at,
  });
  await insertRow(env.DB, "initiative_candidates", {
    id: `${id}-c`,
    initiative_id: id,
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
  });
};

const addDecision = (initiativeId: string, number: number, build = true) =>
  insertRow(env.DB, "initiative_decisions", {
    number,
    initiative_id: initiativeId,
    candidate_id: build ? `${initiativeId}-c` : null,
    conclusion: build ? "build" : "dont_build",
    reason: "根拠がある",
    scheduled_on: build ? "2026-12-05" : null,
    judged_on: build ? "2026-12-19" : null,
    decided_by: "taiki",
    decided_at: at,
    prompt: build ? "作って" : null,
  });

const addResult = (id: string, number: number, reportedAt: number, pullRequests: string[] = []) =>
  insertRow(env.DB, "decision_results", {
    id,
    decision_number: number,
    workspace: "acme",
    outcome: "completed",
    pull_requests: JSON.stringify(pullRequests),
    reported_at: reportedAt,
  });

// A routine that starts sessions session_1, session_2, … and remembers what it was sent.
const fakeRoutine = () => {
  const sent: string[] = [];
  const fire: FireRoutine = async (text) => {
    sent.push(text);
    const id = `session_${sent.length}`;
    return { ok: true, sessionId: id, sessionUrl: `https://claude.ai/code/${id}` };
  };
  return { sent, fire };
};

const launch = (initiativeId: string, fire: FireRoutine | null, now = at) =>
  launchRun(createDatabase(env.DB), initiativeId, fire, new Date(now));

const runsOf = async (initiativeId: string): Promise<FactoryRun[]> => {
  const res = await app.request(`/api/initiatives/${initiativeId}`, {}, env);
  return ((await res.json()) as { initiative: InitiativeDetail }).initiative.runs;
};

describe("launchRun", () => {
  test("sends only the decision id, records the session, and shows it as running", async () => {
    await addInitiative("a");
    await addDecision("a", 3);
    const routine = fakeRoutine();

    const result = await launch("a", routine.fire);

    expect(routine.sent).toEqual(["LB-3"]);
    const run: FactoryRun = {
      sessionUrl: "https://claude.ai/code/session_1",
      startedAt: new Date(at).toISOString(),
      status: "running",
      pullRequests: [],
    };
    expect(result).toEqual({ ok: true, run });
    expect(await runsOf("a")).toEqual([run]);
  });

  test("refuses a second start while a run has not come back, without firing", async () => {
    await addInitiative("a");
    await addDecision("a", 1);
    const routine = fakeRoutine();
    await launch("a", routine.fire);

    expect(await launch("a", routine.fire, at + minute)).toEqual({
      ok: false,
      error: "run_in_progress",
    });
    expect(routine.sent).toHaveLength(1);
  });

  test("starts again once the run has reported back", async () => {
    await addInitiative("a");
    await addDecision("a", 1);
    const routine = fakeRoutine();
    await launch("a", routine.fire);
    await addResult("r1", 1, at + hour, ["https://github.com/o/r/pull/1"]);

    expect((await launch("a", routine.fire, at + 2 * hour)).ok).toBe(true);
    expect(routine.sent).toHaveLength(2);
  });

  test("only starts the current decision, and never a decision not to build", async () => {
    await addInitiative("a");
    const routine = fakeRoutine();
    expect(await launch("a", routine.fire)).toEqual({ ok: false, error: "not_launchable" });
    await addDecision("a", 1, false);
    expect(await launch("a", routine.fire)).toEqual({ ok: false, error: "not_launchable" });
    expect(await launch("missing", routine.fire)).toEqual({
      ok: false,
      error: "initiative_not_found",
    });
    expect(routine.sent).toEqual([]);
  });

  test("records nothing when the routine is not set up or refuses", async () => {
    await addInitiative("a");
    await addDecision("a", 1);
    expect(await launch("a", null)).toEqual({ ok: false, error: "factory_not_configured" });
    expect(await launch("a", async () => ({ ok: false, status: 429 }))).toEqual({
      ok: false,
      error: "fire_failed",
    });
    expect(await runsOf("a")).toEqual([]);
  });
});

describe("POST /api/initiatives/{id}/runs", () => {
  test("answers 503 when the routine's URL and token are not set", async () => {
    await addInitiative("a");
    await addDecision("a", 1);
    const res = await app.request("/api/initiatives/a/runs", { method: "POST" }, env);
    expect([res.status, await res.json()]).toEqual([503, { error: "factory_not_configured" }]);
  });

  test("answers 404 for an unknown initiative and 409 for one without a decision", async () => {
    await addInitiative("a");
    const post = (id: string) =>
      app.request(`/api/initiatives/${id}/runs`, { method: "POST" }, env);
    expect((await post("missing")).status).toBe(404);
    const res = await post("a");
    expect([res.status, await res.json()]).toEqual([409, { error: "not_launchable" }]);
  });
});

describe("toFactoryRuns", () => {
  const run = (startedAt: number, n: number) => ({
    sessionUrl: `https://claude.ai/code/session_${n}`,
    startedAt: new Date(startedAt),
  });
  const result = (
    reportedAt: number,
    outcome: "completed" | "abandoned",
    pullRequests: string[] = [],
  ) => ({ reportedAt: new Date(reportedAt), outcome, pullRequests });

  test("gives each result to the latest run that started before it, newest run first", () => {
    const runs = toFactoryRuns(
      [run(at + 3 * hour, 2), run(at, 1)],
      [
        result(at - minute, "completed", ["https://github.com/o/r/pull/0"]),
        result(at + hour, "completed", ["https://github.com/o/r/pull/1"]),
        result(at + 2 * hour, "completed", ["https://github.com/o/r/pull/1"]),
        result(at + 4 * hour, "abandoned"),
      ],
      new Date(at + 5 * hour),
    );
    expect(
      runs.map(({ sessionUrl, status, pullRequests }) => [sessionUrl, status, pullRequests]),
    ).toEqual([
      ["https://claude.ai/code/session_2", "abandoned", []],
      ["https://claude.ai/code/session_1", "completed", ["https://github.com/o/r/pull/1"]],
    ]);
  });

  test("calls a run silent for 6 hours no_response, and running until then", () => {
    const status = (now: number) => toFactoryRuns([run(at, 1)], [], new Date(now))[0]?.status;
    expect(status(at + 6 * hour - 1)).toBe("running");
    expect(status(at + 6 * hour)).toBe("no_response");
  });

  test("a result after 6 hours still completes the run", () => {
    const [only] = toFactoryRuns(
      [run(at, 1)],
      [result(at + 7 * hour, "completed")],
      new Date(at + 8 * hour),
    );
    expect(only?.status).toBe("completed");
  });
});

describe("routineFirer", () => {
  const configured = {
    DB: createTestDatabase(),
    FACTORY_ROUTINE_URL: "https://api.anthropic.com/v1/claude_code/routines/trig_1/fire",
    FACTORY_ROUTINE_TOKEN: "sk-ant-oat01-test",
  };

  test("is null until both the URL and the token are set", () => {
    expect(routineFirer({ DB: configured.DB })).toBeNull();
    expect(routineFirer({ ...configured, FACTORY_ROUTINE_TOKEN: "" })).toBeNull();
  });

  test("posts the text with the token and returns the session", async () => {
    const calls: [string, RequestInit | undefined][] = [];
    const fire = routineFirer(configured, (async (url: string, init?: RequestInit) => {
      calls.push([url, init]);
      return Response.json({
        type: "routine_fire",
        claude_code_session_id: "session_9",
        claude_code_session_url: "https://claude.ai/code/session_9",
      });
    }) as typeof fetch);

    expect(await fire?.("LB-9")).toEqual({
      ok: true,
      sessionId: "session_9",
      sessionUrl: "https://claude.ai/code/session_9",
    });
    const [url, init] = calls[0] ?? [];
    expect(url).toBe(configured.FACTORY_ROUTINE_URL);
    const headers = init?.headers as Record<string, string> | undefined;
    expect(headers?.["Authorization"]).toBe("Bearer sk-ant-oat01-test");
    expect(headers?.["anthropic-version"]).toBe("2023-06-01");
    expect(init?.body).toBe(JSON.stringify({ text: "LB-9" }));
  });

  test("fails on an error status or an answer without a session", async () => {
    const answer = (response: Response) =>
      routineFirer(configured, (async () => response) as unknown as typeof fetch);
    expect(await answer(Response.json({}, { status: 429 }))?.("LB-1")).toEqual({
      ok: false,
      status: 429,
    });
    expect(await answer(Response.json({ type: "routine_fire" }))?.("LB-1")).toEqual({
      ok: false,
      status: 200,
    });
  });
});
