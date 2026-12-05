// Starting the demo over. The one exception to "decisions are only ever added" (ADR 0031): remove
// this route when real decisions are made. There is no auth, so it works only where the Worker var
// DEMO_RESET_ENABLED is "true" (local dev and PR previews, see apps/web/cloudflare.config.ts);
// everywhere else, production included, it answers 404.
import type { RouteHandler } from "@hono/zod-openapi";
import { decisionResults, factoryRuns, initiativeDecisions, initiatives } from "@kfc/db";
import { and, inArray, min, notInArray } from "drizzle-orm";
import { type Bindings, createDatabase } from "../env.ts";
import type { resetDemoRoute } from "../routes.ts";

// The initiatives the seed agrees on (migrations 0009 and 0012). Their first decision is part of
// the demo data, so a reset keeps it; any decision added on them in the demo goes like the others.
const seededAgreed = ["claim-status-lookup", "notes-page", "call-recap", "callback-scheduling"];

export const resetDemoHandler: RouteHandler<typeof resetDemoRoute, { Bindings: Bindings }> = async (
  c,
) => {
  if (c.env.DEMO_RESET_ENABLED !== "true") return c.json({ error: "demo_reset_disabled" }, 404);
  const db = createDatabase(c.env.DB);
  const kept = db
    .select({ number: min(initiativeDecisions.number) })
    .from(initiativeDecisions)
    .where(inArray(initiativeDecisions.initiativeId, seededAgreed))
    .groupBy(initiativeDecisions.initiativeId);
  // One batch: the status goes back first, so "agreed with no decision" is never seen. A trigger
  // records the largest deleted number, so that no later decision reuses it (migration 0005).
  const [, , , deleted] = await db.batch([
    db
      .update(initiatives)
      .set({ status: "in_review" })
      .where(
        and(
          inArray(
            initiatives.id,
            db.select({ id: initiativeDecisions.initiativeId }).from(initiativeDecisions),
          ),
          notInArray(initiatives.id, seededAgreed),
        ),
      ),
    // The results go before the decisions they point at. The API keys stay.
    db.delete(decisionResults).where(notInArray(decisionResults.decisionNumber, kept)),
    db.delete(factoryRuns).where(notInArray(factoryRuns.decisionNumber, kept)),
    db
      .delete(initiativeDecisions)
      .where(notInArray(initiativeDecisions.number, kept))
      .returning({ number: initiativeDecisions.number }),
  ]);
  return c.json({ deletedDecisions: deleted.length }, 200);
};
