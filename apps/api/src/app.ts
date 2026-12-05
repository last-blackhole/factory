import { OpenAPIHono } from "@hono/zod-openapi";
import { resetDemoHandler } from "./demo/handlers.ts";
import type { Bindings } from "./env.ts";
import {
  createInitiativeDecisionHandler,
  getInitiativeHandler,
  listInitiativesHandler,
} from "./initiatives/handlers.ts";
import { createDecisionHandler, listDecisionsHandler } from "./ledger/handlers.ts";
import {
  createDecisionRoute,
  createInitiativeDecisionRoute,
  getInitiativeRoute,
  healthRoute,
  listDecisionsRoute,
  listInitiativesRoute,
  listSignalsRoute,
  resetDemoRoute,
} from "./routes.ts";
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
  .openapi(resetDemoRoute, resetDemoHandler);

export const openApiConfig = {
  openapi: "3.1.0",
  info: { title: "c0mpiled-kfc API", version: "0.0.0" },
};

// The OpenAPI document, generated from the routes in `routes.ts`.
// `bun run openapi` writes the same document to `openapi.json`, from which the
// web app generates its client.
app.doc31("/openapi.json", openApiConfig);
