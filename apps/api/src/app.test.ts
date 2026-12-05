import { beforeEach, describe, expect, test } from "bun:test";
import { impactValues } from "@kfc/shared";
import committedDocument from "../openapi.json";
import { app, type Bindings, openApiConfig } from "./app.ts";
import { createTestDatabase } from "./test-support.ts";

let env: Bindings;
beforeEach(() => {
  env = { DB: createTestDatabase() };
});

const post = (body: unknown) =>
  app.request(
    "/api/decisions",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
    env,
  );

const valid = {
  kind: "not_built",
  subject: "Onboarding checklist",
  reason: "No evidence that it changes activation",
  outcomeRef: "activation/first-task-completed",
  decidedBy: "taiki",
};

describe("GET /api/health", () => {
  test("answers ok", async () => {
    const res = await app.request("/api/health", {}, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});

describe("GET /api/decisions", () => {
  test("is empty at first", async () => {
    const res = await app.request("/api/decisions", {}, env);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ decisions: [] });
  });

  test("lists what was added, newest first", async () => {
    await post({ ...valid, subject: "First" });
    await Bun.sleep(2);
    await post({ ...valid, subject: "Second" });

    const res = await app.request("/api/decisions", {}, env);
    const body = (await res.json()) as { decisions: { subject: string }[] };
    expect(body.decisions.map((decision) => decision.subject)).toEqual(["Second", "First"]);
  });
});

describe("POST /api/decisions", () => {
  test("stores a decision and returns it", async () => {
    const res = await post(valid);
    expect(res.status).toBe(201);
    const body = (await res.json()) as { decision: Record<string, unknown> };
    expect(body.decision).toMatchObject({ ...valid, hypothesisId: null });
    expect(typeof body.decision["id"]).toBe("string");
    expect(Number.isNaN(Date.parse(String(body.decision["decidedAt"])))).toBe(false);
  });

  test("rejects a decision without a reason", async () => {
    const res = await post({ ...valid, reason: " " });
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_decision" });
  });

  test("rejects an unknown kind", async () => {
    const res = await post({ ...valid, kind: "maybe" });
    expect(res.status).toBe(400);
  });

  test("rejects a body that is not JSON as unsupported", async () => {
    const res = await app.request(
      "/api/decisions",
      { method: "POST", headers: { "content-type": "text/plain" }, body: "hello" },
      env,
    );
    expect(res.status).toBe(415);
  });
});

describe("GET /api/openapi.json", () => {
  test("describes every route and the shared schemas", async () => {
    const res = await app.request("/api/openapi.json", {}, env);
    expect(res.status).toBe(200);
    const doc = (await res.json()) as {
      openapi: string;
      paths: Record<string, Record<string, unknown>>;
      components: { schemas: Record<string, unknown> };
    };
    expect(doc.openapi).toBe("3.1.0");
    expect(Object.keys(doc.paths).sort()).toEqual([
      "/api/decisions",
      "/api/demo/reset",
      "/api/events",
      "/api/health",
      "/api/initiatives",
      "/api/initiatives/{id}",
      "/api/initiatives/{id}/decisions",
      "/api/initiatives/{id}/runs",
      "/api/notifications/slack",
      "/api/signals",
    ]);
    expect(Object.keys(doc.paths["/api/decisions"] ?? {}).sort()).toEqual(["get", "post"]);
    expect(Object.keys(doc.components.schemas).sort()).toEqual([
      "Candidate",
      "Decision",
      "DecisionConflictResponse",
      "ErrorResponse",
      "FactoryNotConfiguredResponse",
      "FactoryRun",
      "FireFailedResponse",
      "Gate",
      "GateNotPassedResponse",
      "ImpactCounts",
      "InitiativeDecision",
      "InitiativeDetail",
      "InitiativeSummary",
      "NewBehaviorEvent",
      "NewDecision",
      "NewInitiativeDecision",
      "NotLaunchableResponse",
      "RunInProgressResponse",
      "Signal",
      "SlackNotification",
    ]);
  });
});

describe("openapi.json", () => {
  test("matches the routes; run `bun run openapi` in apps/api if this fails", () => {
    expect(committedDocument).toEqual(
      JSON.parse(JSON.stringify(app.getOpenAPI31Document(openApiConfig))),
    );
  });
});

describe("openapi.json enums", () => {
  // The generated client takes its types from the document, so a value missing here is a value the
  // web app cannot type.
  test("lists every impact value the API can return", () => {
    const impact = committedDocument.components.schemas.Candidate.properties.rice.properties.impact;
    const listed = (JSON.stringify(impact).match(/\d+(\.\d+)?/g) ?? []).map(Number);
    expect(listed.toSorted()).toEqual([...impactValues].toSorted());
  });
});

describe("rows are only ever added", () => {
  test("there is no way to update or delete a decision", async () => {
    const created = (await (await post(valid)).json()) as { decision: { id: string } };
    for (const method of ["PUT", "PATCH", "DELETE"]) {
      const res = await app.request(`/api/decisions/${created.decision.id}`, { method }, env);
      expect(res.status).toBe(404);
    }
    const list = (await (await app.request("/api/decisions", {}, env)).json()) as {
      decisions: unknown[];
    };
    expect(list.decisions).toHaveLength(1);
  });
});
