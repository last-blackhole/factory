import { beforeEach, describe, expect, test } from "bun:test";
import { app, type Bindings } from "./app.ts";
import { generateKey, hashKey } from "./mcp-auth.ts";
import { createTestDatabase, insertRow } from "./test-support.ts";

let env: Bindings;
beforeEach(() => {
  env = { DB: createTestDatabase() };
});

type RpcResult = {
  tools?: { name: string; annotations?: { readOnlyHint?: boolean } }[];
  content?: { type: string; text: string }[];
  structuredContent?: Record<string, unknown>;
  isError?: boolean;
  serverInfo?: { name: string };
};

// Sends one JSON-RPC request the way an MCP client does over Streamable HTTP.
const send = (method: string, params: Record<string, unknown>, authorization?: string) =>
  app.request(
    "/api/mcp",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...(authorization !== undefined && { authorization }),
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
    },
    env,
  );

async function rpc(
  method: string,
  params: Record<string, unknown> = {},
  authorization?: string,
): Promise<RpcResult> {
  const res = await send(method, params, authorization);
  expect(res.status).toBe(200);
  const text = await res.text();
  // The answer is either plain JSON or a single server-sent event.
  const json = text.startsWith("{") ? text : (/^data: (.*)$/m.exec(text)?.[1] ?? "");
  const message = JSON.parse(json) as { result?: RpcResult; error?: { message: string } };
  if (message.result === undefined) throw new Error(message.error?.message ?? text);
  return message.result;
}

const callTool = (name: string, args: Record<string, unknown> = {}, authorization?: string) =>
  rpc("tools/call", { name, arguments: args }, authorization);

// A workspace with an API key. The key is made here, so that no key is written in the repository.
async function addKey(workspace: string): Promise<string> {
  const key = generateKey();
  await insertRow(env.DB, "mcp_api_keys", {
    key_hash: await hashKey(key),
    workspace,
    created_at: at,
  });
  return key;
}

type Row = Record<string, string | number | null>;
const at = 1796094000000;

// An initiative that can be agreed: goals, a measurement, and one candidate
// (`<id>-extend`) whose RICE score follows from `reach`.
async function addInitiative(id: string, reach: number) {
  await insertRow(env.DB, "initiatives", {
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
  });
  await insertRow(env.DB, "initiative_candidates", {
    id: `${id}-extend`,
    initiative_id: id,
    approach: "extend",
    title: `案 ${id}`,
    summary: "請求の詳細画面に承認のボタンを足す",
    reach,
    impact: 2,
    confidence: 0.8,
    effort: 2,
    nav_entries: 5,
    concepts: 12,
    settings: 9,
    operations: 2,
    reuses: "請求の詳細画面",
  });
}

async function addSignal(id: string, initiativeId: string, over: Row = {}) {
  await insertRow(env.DB, "signals", {
    id,
    kind: "inquiry",
    quote: `承認のたびに画面を行き来している ${id}`,
    source_location: `demo:${id}`,
    source_position: "3 件目",
    fetched_at: at,
    ...over,
  });
  await insertRow(env.DB, "evidence", {
    id: `${id}-${initiativeId}`,
    signal_id: id,
    initiative_id: initiativeId,
    created_at: at,
  });
}

// Decides through the API, the way the Decision room does.
async function decide(initiativeId: string, choice: "adopt" | "dont_build") {
  const res = await app.request(
    `/api/initiatives/${initiativeId}/decisions`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        choice,
        ...(choice === "adopt" && {
          candidateId: `${initiativeId}-extend`,
          scheduledOn: "2026-12-19",
          judgedOn: "2027-01-16",
        }),
        reason: "既存の画面で足りる",
        decidedBy: "taiki",
        locale: "ja",
      }),
    },
    env,
  );
  expect(res.status).toBe(201);
}

// Initiative `a` (the higher score) and `b`, each with one signal.
async function addTwoInitiatives() {
  await addInitiative("a", 120);
  await addSignal("a-signal", "a");
  await addInitiative("b", 60);
  await addSignal("b-signal", "b", { quote: "一括で取り消したい" });
}

describe("POST /api/mcp", () => {
  test("answers initialize as the Last Blackhole server", async () => {
    const result = await rpc("initialize", {
      protocolVersion: "2025-06-18",
      capabilities: {},
      clientInfo: { name: "test", version: "0" },
    });
    expect(result.serverInfo?.name).toBe("last-blackhole");
  });

  test("lists every tool to everyone, and only report_result writes", async () => {
    const { tools } = await rpc("tools/list");
    expect(tools?.map((tool) => [tool.name, tool.annotations?.readOnlyHint])).toEqual([
      ["list_decisions", true],
      ["get_decision", true],
      ["search_signals", true],
      ["report_result", false],
      ["list_results", true],
    ]);
  });
});

describe("OAuth discovery", () => {
  // The server has no authorization. A client that probes for OAuth metadata
  // must get 404, not a page it would try to parse as JSON.
  test.each([
    "/.well-known/oauth-protected-resource",
    "/.well-known/oauth-protected-resource/api/mcp",
    "/.well-known/oauth-authorization-server",
  ])("answers 404 on %s", async (path) => {
    const response = await app.request(path, {}, env);
    expect(response.status).toBe(404);
  });
});

describe("list_decisions", () => {
  test("returns nothing before any decision is made", async () => {
    await addTwoInitiatives();
    expect((await callTool("list_decisions")).structuredContent).toEqual({ decisions: [] });
  });

  test("ranks the agreed decisions by the score of the chosen candidate", async () => {
    await addTwoInitiatives();
    await decide("b", "adopt");
    await decide("a", "adopt");

    expect((await callTool("list_decisions")).structuredContent).toEqual({
      decisions: [
        { id: "LB-2", conclusion: "reuse", subject: "施策 a", status: "agreed", rank: 1 },
        { id: "LB-1", conclusion: "reuse", subject: "施策 b", status: "agreed", rank: 2 },
      ],
    });
  });

  test("leaves out an initiative that was decided as 'don't build'", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    await decide("b", "dont_build");

    const result = await callTool("list_decisions");
    expect(result.structuredContent).toMatchObject({ decisions: [{ id: "LB-1" }] });
  });

  test("returns only the current decision of an initiative", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    await decide("a", "adopt");

    const result = await callTool("list_decisions");
    expect(result.structuredContent).toMatchObject({ decisions: [{ id: "LB-2", rank: 1 }] });
  });

  test("answers in English when asked", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");

    const result = await callTool("list_decisions", { locale: "en" });
    expect(result.structuredContent).toMatchObject({ decisions: [{ subject: "EN 施策 a" }] });
  });
});

describe("get_decision", () => {
  test("returns the prompt that was stored when the decision was made", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");

    const result = await callTool("get_decision", { id: "LB-1" });
    const prompt = result.content?.[0]?.text ?? "";
    expect(result.structuredContent).toEqual({
      id: "LB-1",
      conclusion: "reuse",
      prompt,
      measurement: {
        event: "invoice_approved",
        threshold: "操作回数の中央値が 3 回以下",
        judgedOn: "2027-01-16",
      },
    });
    expect(prompt).toContain("LB-1");
    expect(prompt).toContain("既存の画面で足りる");
    expect(prompt).toContain("承認のたびに画面を行き来している a-signal");
    expect(prompt).toContain("invoice_approved");
  });

  test("returns the threshold in English when asked, and the prompt as it was written", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");

    const ja = await callTool("get_decision", { id: "LB-1" });
    const en = await callTool("get_decision", { id: "LB-1", locale: "en" });
    expect(en.structuredContent).toMatchObject({
      prompt: ja.structuredContent?.["prompt"],
      measurement: { event: "invoice_approved", threshold: "EN 操作回数の中央値が 3 回以下" },
    });
  });

  test("does not hand over a 'don't build' decision", async () => {
    await addTwoInitiatives();
    await decide("a", "dont_build");

    const result = await callTool("get_decision", { id: "LB-1" });
    expect(result.isError).toBe(true);
    expect(result.content?.[0]?.text).toStartWith("決定 LB-1 は見つかりません。");
  });

  test("does not hand over a decision that a newer one replaced", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    await decide("a", "dont_build");

    expect((await callTool("get_decision", { id: "LB-1" })).isError).toBe(true);
  });

  test("reports a decision that does not exist", async () => {
    expect((await callTool("get_decision", { id: "LB-99" })).isError).toBe(true);
  });
});

describe("search_signals", () => {
  const quotes = (result: RpcResult) =>
    ((result.structuredContent?.["signals"] ?? []) as { quote: string }[]).map(
      (signal) => signal.quote,
    );

  test("finds the signals whose quote contains the query, with their source", async () => {
    await addTwoInitiatives();

    const result = await callTool("search_signals", { query: "取り消し" });
    expect(result.structuredContent).toEqual({
      signals: [
        {
          kind: "inquiry",
          quote: "一括で取り消したい",
          sourceLocation: "demo:b-signal",
          sourcePosition: "3 件目",
          fetchedAt: new Date(at).toISOString(),
        },
      ],
    });
  });

  test("ignores case, and treats % as an ordinary character", async () => {
    await addTwoInitiatives();
    await addSignal("c-signal", "a", { quote: "CSV で出したい" });

    expect(quotes(await callTool("search_signals", { query: "csv" }))).toEqual(["CSV で出したい"]);
    expect(quotes(await callTool("search_signals", { query: "%" }))).toEqual([]);
  });

  test("narrows the search to the evidence of one decision", async () => {
    await addTwoInitiatives();
    await addSignal("a-other", "a", { quote: "承認の履歴を見たい" });
    await decide("a", "adopt");

    const result = await callTool("search_signals", { query: "承認", decisionId: "LB-1" });
    expect(quotes(result).toSorted()).toEqual([
      "承認のたびに画面を行き来している a-signal",
      "承認の履歴を見たい",
    ]);
    expect(
      quotes(await callTool("search_signals", { query: "取り消し", decisionId: "LB-1" })),
    ).toEqual([]);
  });

  test("returns every signal behind a decision when there is no query", async () => {
    await addTwoInitiatives();
    await addSignal("a-other", "a", { quote: "履歴を見たい" });
    await decide("a", "adopt");

    const result = await callTool("search_signals", { decisionId: "LB-1" });
    expect(quotes(result).toSorted()).toEqual([
      "履歴を見たい",
      "承認のたびに画面を行き来している a-signal",
    ]);
  });

  test("refuses a search with neither a query nor a decision", async () => {
    await addTwoInitiatives();

    const result = await callTool("search_signals", {});
    expect(result.isError).toBe(true);
    expect(result.content?.[0]?.text).toContain("query か decisionId");
  });

  test("reports a decision that is not handed over", async () => {
    await addTwoInitiatives();
    await decide("a", "dont_build");

    const result = await callTool("search_signals", { query: "承認", decisionId: "LB-1" });
    expect(result.isError).toBe(true);
    expect((await callTool("search_signals", { decisionId: "LB-1" })).isError).toBe(true);
  });

  test("searches the English quotes when asked", async () => {
    await addTwoInitiatives();

    const result = await callTool("search_signals", { query: "EN 一括", locale: "en" });
    expect(quotes(result)).toEqual(["EN 一括で取り消したい"]);
  });
});

describe("the API key", () => {
  const bearer = (key: string) => `Bearer ${key}`;

  test("is not needed to read", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    expect((await callTool("list_decisions")).structuredContent).toMatchObject({
      decisions: [{ id: "LB-1" }],
    });
  });

  test("lets a workspace read", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    const key = await addKey("acme");
    const result = await callTool("get_decision", { id: "LB-1" }, bearer(key));
    expect(result.isError).toBeUndefined();
  });

  test.each([
    ["an unknown key", () => bearer(generateKey())],
    ["a malformed key", () => bearer("lb_short")],
    ["a key without the prefix", () => bearer("x".repeat(43))],
    ["another scheme", () => `Basic ${generateKey()}`],
    ["an empty header", () => ""],
  ])("is refused with 401 for a read when it is %s", async (_name, authorization) => {
    await addKey("acme");
    const res = await send(
      "tools/call",
      { name: "list_decisions", arguments: {} },
      authorization(),
    );
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toBe("Bearer");
    expect(await res.json()).toEqual({
      error: "unauthorized",
      message: "API キーを確かめてください。",
    });
  });

  test("is checked on the MCP route only", async () => {
    const res = await app.request(
      "/api/health",
      { headers: { authorization: "Bearer nope" } },
      env,
    );
    expect(res.status).toBe(200);
  });
});

describe("report_result", () => {
  const pr = "https://github.com/example/repo/pull/1";
  const reports = async () =>
    (
      (await env.DB.prepare("SELECT * FROM decision_results ORDER BY reported_at, id").all()) as {
        results: Record<string, unknown>[];
      }
    ).results;
  const report = (args: Record<string, unknown>, key: string) =>
    callTool("report_result", { decisionId: "LB-1", ...args }, `Bearer ${key}`);

  test("is refused as a tool error without a key, and stores nothing", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");

    const result = await callTool("report_result", {
      decisionId: "LB-1",
      outcome: "completed",
      pullRequests: [pr],
    });
    expect(result.isError).toBe(true);
    expect(result.content?.[0]?.text).toContain("Authorization: Bearer");
    expect(await reports()).toEqual([]);
  });

  test("stores what was sent, with the workspace of the key", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    const key = await addKey("acme");

    const result = await report(
      {
        outcome: "completed",
        pullRequests: [pr],
        evidence: ["https://github.com/example/repo/actions/runs/1"],
        metrics: [{ name: "invoice_approved", value: 3 }],
        costUsd: 1.25,
        snapshots: ["https://example.com/shot.png"],
      },
      key,
    );
    expect(result.structuredContent).toEqual({ ok: true });
    expect(await reports()).toEqual([
      {
        id: expect.stringMatching(/^[0-9a-f]{64}$/),
        decision_number: 1,
        workspace: "acme",
        outcome: "completed",
        pull_requests: JSON.stringify([pr]),
        evidence: JSON.stringify(["https://github.com/example/repo/actions/runs/1"]),
        snapshots: JSON.stringify(["https://example.com/shot.png"]),
        metrics: JSON.stringify([{ name: "invoice_approved", value: 3 }]),
        cost_usd: 1.25,
        abandoned_reason: null,
        reported_at: expect.any(Number),
      },
    ]);
  });

  test("stores an abandoned result with its reason and empty lists", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    const key = await addKey("acme");

    await report({ outcome: "abandoned", abandonedReason: "既存の画面で足りた" }, key);
    expect(await reports()).toMatchObject([
      {
        outcome: "abandoned",
        abandoned_reason: "既存の画面で足りた",
        pull_requests: "[]",
        metrics: "[]",
        cost_usd: null,
      },
    ]);
  });

  test("keeps one row when the same report is sent twice, and a row for each different report", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    const key = await addKey("acme");
    const other = await addKey("other");

    await report({ outcome: "completed", pullRequests: [pr] }, key);
    await report({ outcome: "completed", pullRequests: [pr] }, key);
    // "LB-01" is the same decision, and the order of the fields does not matter.
    await callTool(
      "report_result",
      { pullRequests: [pr], outcome: "completed", decisionId: "LB-01" },
      `Bearer ${key}`,
    );
    expect(await reports()).toHaveLength(1);

    await report({ outcome: "completed", pullRequests: [pr, `${pr}0`] }, key);
    expect(await reports()).toHaveLength(2);
    // The same report from another workspace is its own result.
    await report({ outcome: "completed", pullRequests: [pr] }, other);
    expect(await reports()).toHaveLength(3);
  });

  test("gives a later run its own result when it sends the same report as the run before", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    const key = await addKey("acme");
    const startRun = (id: string, startedAt: number) =>
      insertRow(env.DB, "factory_runs", {
        session_id: id,
        decision_number: 1,
        session_url: `https://claude.ai/code/${id}`,
        started_at: startedAt,
      });
    const statuses = async () => {
      const res = await app.request("/api/initiatives/a", {}, env);
      const body = (await res.json()) as { initiative: { runs: { status: string }[] } };
      return body.initiative.runs.map((run) => run.status);
    };

    await startRun("cse_1", Date.now() - 1000);
    await report({ outcome: "completed", pullRequests: [pr] }, key);
    // The next session updates the same pull request and reports it again.
    await startRun("cse_2", Date.now() + 1);
    await Bun.sleep(5);
    await report({ outcome: "completed", pullRequests: [pr] }, key);
    expect(await statuses()).toEqual(["completed", "completed"]);

    // A retry within the same run is still the same row.
    await report({ outcome: "completed", pullRequests: [pr] }, key);
    expect(await reports()).toHaveLength(2);
  });

  test("rejects a result that does not fit its outcome, and stores nothing", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    const key = await addKey("acme");

    const rejected = [
      { outcome: "completed" },
      { outcome: "completed", pullRequests: [] },
      { outcome: "completed", pullRequests: [pr], abandonedReason: "x" },
      { outcome: "abandoned" },
      { outcome: "abandoned", abandonedReason: "   " },
      { outcome: "completed", pullRequests: ["not a url"] },
      { outcome: "completed", pullRequests: [pr], costUsd: -1 },
      // Only http and https links are taken: the links are shown later.
      { outcome: "completed", pullRequests: ["javascript:alert(1)"] },
      { outcome: "completed", pullRequests: [pr], evidence: ["ftp://example.com/log"] },
      { outcome: "completed", pullRequests: [pr], snapshots: ["data:text/html,<p>x</p>"] },
      // One report cannot carry without limit.
      { outcome: "completed", pullRequests: Array.from({ length: 51 }, (_, i) => `${pr}${i}`) },
      { outcome: "abandoned", abandonedReason: "x".repeat(2001) },
      { outcome: "completed", pullRequests: [pr], metrics: [{ name: "", value: 1 }] },
    ];
    for (const args of rejected) {
      const result = await report(args, key);
      expect(result.isError).toBe(true);
      expect(result.content?.[0]?.text).toContain("Input validation error");
    }
    expect(await reports()).toEqual([]);
  });

  test("still answers ok when a stored report is sent again after its decision was replaced", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    const key = await addKey("acme");
    await report({ outcome: "completed", pullRequests: [pr] }, key);
    // LB-2 replaces LB-1.
    await decide("a", "adopt");

    // The same report is already in, so a retry succeeds and adds nothing.
    expect(
      (await report({ outcome: "completed", pullRequests: [pr] }, key)).structuredContent,
    ).toEqual({ ok: true });
    // A new report for the replaced decision is refused.
    const changed = await report({ outcome: "completed", pullRequests: [`${pr}0`] }, key);
    expect(changed.content?.[0]?.text).toStartWith("決定 LB-1 は見つかりません。");
    expect(await reports()).toMatchObject([{ decision_number: 1 }]);
  });

  test("answers not found for a decision that is not handed over, and stores nothing", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    await decide("a", "adopt");
    await decide("b", "dont_build");
    const key = await addKey("acme");

    // LB-1 was replaced by LB-2, LB-3 is "don't build", LB-99 does not exist.
    for (const decisionId of ["LB-1", "LB-3", "LB-99"]) {
      const result = await report({ decisionId, outcome: "completed", pullRequests: [pr] }, key);
      expect(result.isError).toBe(true);
      expect(result.content?.[0]?.text).toStartWith(`決定 ${decisionId} は見つかりません。`);
    }
    expect(await reports()).toEqual([]);
  });
});

describe("list_results", () => {
  const pr = "https://github.com/example/repo/pull/1";
  const report = (args: Record<string, unknown>, key: string) =>
    callTool("report_result", { decisionId: "LB-1", ...args }, `Bearer ${key}`);
  const list = (args: Record<string, unknown>, key: string) =>
    callTool("list_results", args, `Bearer ${key}`);

  test("is refused as a tool error without a key", async () => {
    const result = await callTool("list_results");
    expect(result.isError).toBe(true);
    expect(result.content?.[0]?.text).toContain("Authorization: Bearer");
  });

  test("returns what the workspace reported, newest first", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    await decide("b", "adopt");
    const key = await addKey("acme");
    await report({ outcome: "completed", pullRequests: [pr], costUsd: 1.5 }, key);
    // Results are ordered by when they came in.
    await new Promise((resolve) => setTimeout(resolve, 2));
    await report({ decisionId: "LB-2", outcome: "abandoned", abandonedReason: "不要だった" }, key);

    const result = await list({}, key);
    expect(result.structuredContent).toEqual({
      results: [
        {
          decisionId: "LB-2",
          outcome: "abandoned",
          pullRequests: [],
          evidence: [],
          metrics: [],
          costUsd: null,
          snapshots: [],
          abandonedReason: "不要だった",
          reportedAt: expect.any(String),
        },
        {
          decisionId: "LB-1",
          outcome: "completed",
          pullRequests: [pr],
          evidence: [],
          metrics: [],
          costUsd: 1.5,
          snapshots: [],
          abandonedReason: null,
          reportedAt: expect.any(String),
        },
      ],
    });
  });

  test("narrows to one decision, and leaves out other workspaces", async () => {
    await addTwoInitiatives();
    await decide("a", "adopt");
    await decide("b", "adopt");
    const key = await addKey("acme");
    const other = await addKey("other");
    await report({ outcome: "completed", pullRequests: [pr] }, key);
    await report({ decisionId: "LB-2", outcome: "completed", pullRequests: [pr] }, key);
    await report({ outcome: "completed", pullRequests: [`${pr}0`] }, other);

    const ids = (result: RpcResult) =>
      ((result.structuredContent?.["results"] ?? []) as { decisionId: string }[]).map(
        (row) => row.decisionId,
      );
    expect(ids(await list({ decisionId: "LB-1" }, key))).toEqual(["LB-1"]);
    expect(ids(await list({}, other))).toEqual(["LB-1"]);
  });

  test("answers an empty list, not 'not found', for a decision with no results", async () => {
    await addTwoInitiatives();
    await decide("a", "dont_build");
    const key = await addKey("acme");

    for (const decisionId of ["LB-1", "LB-99"]) {
      const result = await list({ decisionId }, key);
      expect(result.isError).toBeUndefined();
      expect(result.structuredContent).toEqual({ results: [] });
    }
  });
});
