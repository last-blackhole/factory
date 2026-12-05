// Slack notifications from GitHub Actions (ADR 0058). They pass through the Worker so that each one
// leaves a trace, with a span for the fetch to Slack, in the Workers OpenTelemetry (ADR 0055).
import type { RouteHandler } from "@hono/zod-openapi";
import type { Bindings } from "../env.ts";
import { sha256Hex } from "../mcp-auth.ts";
import type { notifySlackRoute } from "../routes.ts";

// Compares hashes, so the time taken does not depend on how much of the token matches.
const tokenMatches = async (expected: string, authorization: string | undefined) => {
  const given = /^Bearer (\S+)$/i.exec(authorization ?? "")?.[1];
  if (given === undefined) return false;
  return (await sha256Hex(given)) === (await sha256Hex(expected));
};

export const notifySlackHandler: RouteHandler<
  typeof notifySlackRoute,
  { Bindings: Bindings }
> = async (c) => {
  const { NOTIFICATIONS_TOKEN: token, SLACK_WEBHOOK_URL: webhook } = c.env;
  if (!token || !webhook) return c.json({ error: "notifications_not_configured" }, 503);
  if (!(await tokenMatches(token, c.req.header("authorization")))) {
    return c.json({ error: "unauthorized" }, 401);
  }
  const response = await fetch(webhook, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(c.req.valid("json")),
  });
  if (!response.ok) return c.json({ error: "slack_failed" }, 502);
  return c.body(null, 202);
};
