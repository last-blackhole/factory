import { decisionResults, factoryRuns } from "@kfc/db";
import { type FactoryRun, factoryRunSilenceMs } from "@kfc/shared";
import { asc, eq } from "drizzle-orm";
import type { Database } from "../env.ts";

type RunRow = { sessionUrl: string; startedAt: Date };
type ResultRow = {
  outcome: "completed" | "abandoned";
  pullRequests: string[];
  reportedAt: Date;
};

// Gives each result to the run it belongs to: the latest run that started at or before the result
// came back. A result from before the first run (reported by hand, say) belongs to none.
// Runs come back newest first.
export const toFactoryRuns = (runs: RunRow[], results: ResultRow[], now: Date): FactoryRun[] => {
  const ordered = runs.toSorted((a, b) => a.startedAt.getTime() - b.startedAt.getTime());
  return ordered
    .map((run, index): FactoryRun => {
      const end = ordered[index + 1]?.startedAt.getTime() ?? Number.POSITIVE_INFINITY;
      const mine = results
        .filter((r) => r.reportedAt >= run.startedAt && r.reportedAt.getTime() < end)
        .toSorted((a, b) => a.reportedAt.getTime() - b.reportedAt.getTime());
      const latest = mine.at(-1);
      const silent = now.getTime() - run.startedAt.getTime() >= factoryRunSilenceMs;
      return {
        sessionUrl: run.sessionUrl,
        startedAt: run.startedAt.toISOString(),
        status: latest?.outcome ?? (silent ? "no_response" : "running"),
        pullRequests: [...new Set(mine.flatMap((r) => r.pullRequests))],
      };
    })
    .toReversed();
};

export const loadFactoryRuns = async (
  db: Database,
  decisionNumber: number,
  now: Date,
): Promise<FactoryRun[]> => {
  const [runs, results] = await db.batch([
    db
      .select({ sessionUrl: factoryRuns.sessionUrl, startedAt: factoryRuns.startedAt })
      .from(factoryRuns)
      .where(eq(factoryRuns.decisionNumber, decisionNumber))
      .orderBy(asc(factoryRuns.startedAt)),
    db
      .select({
        outcome: decisionResults.outcome,
        pullRequests: decisionResults.pullRequests,
        reportedAt: decisionResults.reportedAt,
      })
      .from(decisionResults)
      .where(eq(decisionResults.decisionNumber, decisionNumber)),
  ]);
  return toFactoryRuns(runs, results, now);
};
