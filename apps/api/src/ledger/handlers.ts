// The provisional `/decisions` routes (ADR 0040). Unchanged by the Decision room.
import type { RouteHandler } from "@hono/zod-openapi";
import { decisions } from "@kfc/db";
import type { Decision } from "@kfc/shared";
import { desc } from "drizzle-orm";
import { type Bindings, createDatabase } from "../env.ts";
import type { createDecisionRoute, listDecisionsRoute } from "../routes.ts";

type DecisionRow = typeof decisions.$inferSelect;

const toDecision = (row: DecisionRow): Decision => ({
  ...row,
  decidedAt: row.decidedAt.toISOString(),
});

export const listDecisionsHandler: RouteHandler<
  typeof listDecisionsRoute,
  { Bindings: Bindings }
> = async (c) => {
  const db = createDatabase(c.env.DB);
  const rows = await db.select().from(decisions).orderBy(desc(decisions.decidedAt)).limit(100);
  return c.json({ decisions: rows.map(toDecision) }, 200);
};

export const createDecisionHandler: RouteHandler<
  typeof createDecisionRoute,
  { Bindings: Bindings }
> = async (c) => {
  const db = createDatabase(c.env.DB);
  const row: DecisionRow = {
    ...c.req.valid("json"),
    id: crypto.randomUUID(),
    decidedAt: new Date(),
  };
  await db.insert(decisions).values(row);
  return c.json({ decision: toDecision(row) }, 201);
};
