import { factoryRuns, initiativeDecisions, initiatives } from "@kfc/db";
import { decisionId, type FactoryRun } from "@kfc/shared";
import { desc, eq } from "drizzle-orm";
import type { Database } from "../env.ts";
import type { FireRoutine } from "./fire.ts";
import { loadFactoryRuns } from "./runs.ts";

type LaunchResult =
  | { ok: true; run: FactoryRun }
  | {
      ok: false;
      error:
        | "initiative_not_found"
        | "not_launchable"
        | "run_in_progress"
        | "factory_not_configured"
        | "fire_failed";
    };

// Starts a factory session for the current decision of an initiative (ADR 0054). Only a decision
// with a prompt (anything but "don't build") can be started, and only when no run of it is still
// running: the routine has no idempotency key, so a second start would be a second session.
// A failed start is not recorded and is not retried.
export const launchRun = async (
  db: Database,
  initiativeId: string,
  fire: FireRoutine | null,
  now: Date,
): Promise<LaunchResult> => {
  const [decision] = await db
    .select({ number: initiativeDecisions.number, prompt: initiativeDecisions.prompt })
    .from(initiativeDecisions)
    .where(eq(initiativeDecisions.initiativeId, initiativeId))
    .orderBy(desc(initiativeDecisions.number))
    .limit(1);
  if (decision === undefined) {
    const [initiative] = await db
      .select({ id: initiatives.id })
      .from(initiatives)
      .where(eq(initiatives.id, initiativeId));
    return {
      ok: false,
      error: initiative === undefined ? "initiative_not_found" : "not_launchable",
    };
  }
  if (decision.prompt === null) return { ok: false, error: "not_launchable" };

  const runs = await loadFactoryRuns(db, decision.number, now);
  if (runs.some((run) => run.status === "running")) return { ok: false, error: "run_in_progress" };
  if (fire === null) return { ok: false, error: "factory_not_configured" };

  const fired = await fire(decisionId(decision.number));
  if (!fired.ok) return { ok: false, error: "fire_failed" };
  await db.insert(factoryRuns).values({
    sessionId: fired.sessionId,
    decisionNumber: decision.number,
    sessionUrl: fired.sessionUrl,
    startedAt: now,
  });
  return {
    ok: true,
    run: {
      sessionUrl: fired.sessionUrl,
      startedAt: now.toISOString(),
      status: "running",
      pullRequests: [],
    },
  };
};
