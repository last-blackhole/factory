import { StreamableHTTPTransport } from "@hono/mcp";
import { OpenAPIHono } from "@hono/zod-openapi";
import { captureException } from "@sentry/cloudflare";
import { resetDemoHandler } from "./demo/handlers.ts";
import { type Bindings, createDatabase } from "./env.ts";
import { createErrorHandler } from "./error-handler.ts";
import { recordBehaviorEventHandler } from "./events/handlers.ts";
import {
  createInitiativeDecisionHandler,
  getInitiativeHandler,
  listInitiativesHandler,
} from "./initiatives/handlers.ts";
import { createDecisionHandler, listDecisionsHandler } from "./ledger/handlers.ts";
import { createMcpServer } from "./mcp.ts";
import { notifySlackHandler } from "./notifications/handlers.ts";
import { resolveCaller } from "./mcp-auth.ts";
import {
  createDecisionRoute,
  createInitiativeDecisionRoute,
  getInitiativeRoute,
  healthRoute,
  launchFactoryRunRoute,
  listDecisionsRoute,
  listInitiativesRoute,
  listSignalsRoute,
  notifySlackRoute,
  recordBehaviorEventRoute,
  resetDemoRoute,
} from "./routes.ts";
import { launchFactoryRunHandler } from "./runs/handlers.ts";
import { listSignalsHandler } from "./signals/handlers.ts";

export type { Bindings };

export const app = new OpenAPIHono<{ Bindings: Bindings }>()
  .basePath("/api")
  .openapi(healthRoute, (c) => c.json({ ok: true as const }, 200))
  .openapi(listDecisionsRoute, listDecisionsHandler)
  .openapi(createDecisionRoute, createDecisionHandler, (result, c) =>
    result.success
      ? undefined
      : c.json({ error: "invalid_decision", issues: result.error.issues }, 400),
  )
  .openapi(listSignalsRoute, listSignalsHandler)
  .openapi(listInitiativesRoute, listInitiativesHandler)
  .openapi(getInitiativeRoute, getInitiativeHandler)
  // A body that does not fit the schema is `invalid_decision` on both decision routes.
  .openapi(createInitiativeDecisionRoute, createInitiativeDecisionHandler, (result, c) =>
    result.success
      ? undefined
      : c.json({ error: "invalid_decision", issues: result.error.issues }, 400),
  )
  .openapi(launchFactoryRunRoute, launchFactoryRunHandler)
  .openapi(resetDemoRoute, resetDemoHandler)
  .openapi(recordBehaviorEventRoute, recordBehaviorEventHandler, (result, c) =>
    result.success
      ? undefined
      : c.json({ error: "invalid_event", issues: result.error.issues }, 400),
  )
  .openapi(notifySlackRoute, notifySlackHandler, (result, c) =>
    result.success
      ? undefined
      : c.json({ error: "invalid_notification", issues: result.error.issues }, 400),
  );

app.onError(createErrorHandler(captureException));

// The handoff MCP server (ADR 0038), as remote MCP over Streamable HTTP.
// There are no sessions: every request gets its own server and transport.
// A key that is sent is checked before anything else, for reads as well (ADR 0050). Only this
// route is checked: `/api/*` stays open (ADR 0011).
app.all("/mcp", async (c) => {
  const db = createDatabase(c.env.DB);
  const caller = await resolveCaller(db, c.req.header("Authorization"));
  if (caller === "rejected") {
    return c.json({ error: "unauthorized", message: "API キーを確かめてください。" }, 401, {
      "WWW-Authenticate": "Bearer",
    });
  }
  const server = createMcpServer(db, caller);
  const transport = new StreamableHTTPTransport();
  await server.connect(transport);
  return (await transport.handleRequest(c)) ?? c.body(null, 204);
});

export const openApiConfig = {
  openapi: "3.1.0",
  info: { title: "c0mpiled-kfc API", version: "0.0.0" },
};

// The OpenAPI document, generated from the routes in `routes.ts`.
// `bun run openapi` writes the same document to `openapi.json`, from which the
// web app generates its client.
app.doc31("/openapi.json", openApiConfig);
