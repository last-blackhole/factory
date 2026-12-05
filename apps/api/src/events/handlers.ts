// Behavior events (ADR 0013). Open like the rest of `/api/*` (ADR 0011): an event carries nothing
// about the person, and the app holds only made-up data.
import type { RouteHandler } from "@hono/zod-openapi";
import { behaviorEvents } from "@kfc/db";
import { type Bindings, createDatabase } from "../env.ts";
import type { recordBehaviorEventRoute } from "../routes.ts";

export const recordBehaviorEventHandler: RouteHandler<
  typeof recordBehaviorEventRoute,
  { Bindings: Bindings }
> = async (c) => {
  const db = createDatabase(c.env.DB);
  await db
    .insert(behaviorEvents)
    .values({ ...c.req.valid("json"), id: crypto.randomUUID(), occurredAt: new Date() });
  return c.body(null, 202);
};
