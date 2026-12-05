import { beforeEach, describe, expect, test } from "bun:test";
import { app, type Bindings } from "../app.ts";
import { createTestDatabase } from "../test-support.ts";

let env: Bindings;
beforeEach(() => {
  env = { DB: createTestDatabase() };
});

const post = (body: unknown) =>
  app.request(
    "/api/events",
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    },
    env,
  );

const rows = async () =>
  (
    await env.DB.prepare("SELECT name, actor, session_id, occurred_at FROM behavior_events").all<{
      name: string;
      actor: string;
      session_id: string;
      occurred_at: number;
    }>()
  ).results;

const valid = {
  name: "prompt_copied",
  actor: "real",
  sessionId: "8f14e45f-ceea-4672-9b5c-3c8c2d1e7a10",
};

describe("POST /api/events", () => {
  test("records the event with the time the API received it", async () => {
    const before = Date.now();
    const res = await post(valid);
    expect(res.status).toBe(202);
    expect(await res.text()).toBe("");

    const [row] = await rows();
    expect(row).toMatchObject({
      name: "prompt_copied",
      actor: "real",
      session_id: valid.sessionId,
    });
    expect(row?.occurred_at).toBeGreaterThanOrEqual(before);
  });

  test("keeps every event, repeats included", async () => {
    await post(valid);
    await post({ ...valid, actor: "simulated" });
    expect((await rows()).map((row) => row.actor)).toEqual(["real", "simulated"]);
  });

  test.each([
    ["an unknown name", { ...valid, name: "page_viewed" }],
    ["an unknown actor", { ...valid, actor: "bot" }],
    ["a session id that is not a UUID", { ...valid, sessionId: "abc" }],
    ["a field the screen must not send", { ...valid, email: "someone@example.com" }],
    ["a missing field", { name: valid.name, actor: valid.actor }],
  ])("rejects %s and records nothing", async (_, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_event" });
    expect(await rows()).toEqual([]);
  });
});
