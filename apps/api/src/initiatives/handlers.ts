import type { RouteHandler } from "@hono/zod-openapi";
import { type Bindings, createDatabase } from "../env.ts";
import type {
  createInitiativeDecisionRoute,
  getInitiativeRoute,
  listInitiativesRoute,
} from "../routes.ts";
import { decide } from "./decide.ts";
import { getInitiativeDetail, listInitiativeSummaries } from "./queries.ts";

export const listInitiativesHandler: RouteHandler<
  typeof listInitiativesRoute,
  { Bindings: Bindings }
> = async (c) =>
  c.json(
    {
      initiatives: await listInitiativeSummaries(
        createDatabase(c.env.DB),
        c.req.valid("query").locale,
      ),
    },
    200,
  );

export const getInitiativeHandler: RouteHandler<
  typeof getInitiativeRoute,
  { Bindings: Bindings }
> = async (c) => {
  const initiative = await getInitiativeDetail(
    createDatabase(c.env.DB),
    c.req.valid("param").id,
    c.req.valid("query").locale,
    new Date(),
  );
  if (initiative === null) return c.json({ error: "initiative_not_found" }, 404);
  return c.json({ initiative }, 200);
};

export const createInitiativeDecisionHandler: RouteHandler<
  typeof createInitiativeDecisionRoute,
  { Bindings: Bindings }
> = async (c) => {
  const result = await decide(
    createDatabase(c.env.DB),
    c.req.valid("param").id,
    c.req.valid("json"),
    new Date(),
  );
  if (result.ok) return c.json({ decision: result.decision }, 201);
  switch (result.error) {
    case "initiative_not_found":
      return c.json({ error: result.error }, 404);
    case "invalid_candidate":
      return c.json({ error: "invalid_decision" }, 400);
    case "measurement_required":
      return c.json({ error: result.error }, 400);
    case "gate_not_passed":
      return c.json({ error: result.error, gate: result.gate }, 409);
    case "decision_conflict":
      return c.json({ error: result.error }, 409);
  }
};
