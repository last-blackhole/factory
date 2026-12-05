import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { app, type Bindings } from "../app.ts";
import { createTestDatabase } from "../test-support.ts";

const WEBHOOK = "https://hooks.slack.test/services/T000/B000/XXXX";
const TOKEN = "notifications-token";

let env: Bindings;
let slackCalls: { url: string; body: unknown }[];
let slackStatus: number;
let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, "fetch">>;

beforeEach(() => {
  env = { DB: createTestDatabase(), NOTIFICATIONS_TOKEN: TOKEN, SLACK_WEBHOOK_URL: WEBHOOK };
  slackCalls = [];
  slackStatus = 200;
  fetchSpy = spyOn(globalThis, "fetch").mockImplementation((async (
    url: string,
    init?: RequestInit,
  ) => {
    slackCalls.push({ url, body: JSON.parse(String(init?.body)) });
    return new Response("ok", { status: slackStatus });
  }) as typeof fetch);
});

afterEach(() => {
  fetchSpy.mockRestore();
});

const post = (body: unknown, authorization: string | null = `Bearer ${TOKEN}`) =>
  app.request(
    "/api/notifications/slack",
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(authorization === null ? {} : { authorization }),
      },
      body: JSON.stringify(body),
    },
    env,
  );

describe("POST /api/notifications/slack", () => {
  test("forwards the message to the Slack webhook", async () => {
    const res = await post({ text: ":white_check_mark: Production deploy succeeded" });
    expect(res.status).toBe(202);
    expect(slackCalls).toEqual([
      { url: WEBHOOK, body: { text: ":white_check_mark: Production deploy succeeded" } },
    ]);
  });

  test.each([
    ["no token", null],
    ["the wrong token", "Bearer something-else"],
    ["another scheme", `Basic ${TOKEN}`],
  ])("refuses %s and sends nothing", async (_, authorization) => {
    const res = await post({ text: "hello" }, authorization);
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "unauthorized" });
    expect(slackCalls).toEqual([]);
  });

  test.each([
    ["no text", {}],
    ["empty text", { text: "" }],
    ["text over 40,000 characters", { text: "x".repeat(40001) }],
    ["fields other than text", { text: "hello", blocks: [] }],
  ])("rejects %s", async (_, body) => {
    const res = await post(body);
    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ error: "invalid_notification" });
    expect(slackCalls).toEqual([]);
  });

  test.each([
    ["the token", "NOTIFICATIONS_TOKEN"],
    ["the webhook", "SLACK_WEBHOOK_URL"],
  ] as const)("answers 503 without %s", async (_, unset) => {
    delete env[unset];
    const res = await post({ text: "hello" });
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: "notifications_not_configured" });
    expect(slackCalls).toEqual([]);
  });

  test("answers 502 when Slack does not accept the message", async () => {
    slackStatus = 404;
    const res = await post({ text: "hello" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ error: "slack_failed" });
  });
});
