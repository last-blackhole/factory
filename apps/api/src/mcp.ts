// The handoff MCP server (ADR 0038): a coding agent receives decisions here.
//
// The tools are registered from the contract in @kfc/shared, the same
// definitions that the developer docs are generated from (ADR 0048). Only
// the tools marked `available` are served, and each must have a handler.
import {
  decisionResults,
  evidence,
  factoryRuns,
  initiativeCandidates,
  initiativeDecisions,
  initiatives,
  signals,
} from "@kfc/db";
import {
  decisionId,
  type HandoffConclusion,
  mcpTools,
  parseDecisionRef,
  riceSchema,
  riceScore,
} from "@kfc/shared";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { and, desc, eq, inArray, max, ne, sql } from "drizzle-orm";
import type * as z from "zod";
import type { Database } from "./env.ts";
import { pick } from "./locale.ts";
import { type Caller, sha256Hex } from "./mcp-auth.ts";

const MAX_SIGNALS = 20;
const MAX_RESULTS = 50;

type AvailableTool = Extract<(typeof mcpTools)[number], { available: true }>;
type ToolResult<Tool extends AvailableTool> = {
  output: z.output<Tool["output"]>;
  /** What an agent that ignores structured output reads. Defaults to the output as JSON. */
  text?: string;
};
// What a handler takes depends on whether the tool needs an API key. Such a handler is given the
// workspace that the key belongs to, and nothing about how it was proven (ADR 0050).
type Handlers = {
  [Tool in AvailableTool as Tool["name"]]: Tool["needsApiKey"] extends true
    ? (db: Database, input: z.output<Tool["input"]>, workspace: string) => Promise<ToolResult<Tool>>
    : (db: Database, input: z.output<Tool["input"]>) => Promise<ToolResult<Tool>>;
};

/** A failure that the coding agent should see as the tool's answer. */
class ToolError extends Error {}

// The current decision of each initiative is the one with the largest number.
const currentNumbers = (db: Database) =>
  db
    .select({ number: max(initiativeDecisions.number) })
    .from(initiativeDecisions)
    .groupBy(initiativeDecisions.initiativeId);

// A decision is handed over only while it is the current one of an agreed
// initiative, and its conclusion is not "don't build" (ADR 0031).
const handedOver = (db: Database) =>
  and(
    inArray(initiativeDecisions.number, currentNumbers(db)),
    ne(initiativeDecisions.conclusion, "dont_build"),
    eq(initiatives.status, "agreed"),
  );

/** The session of the decision's latest factory run, if it was ever started (ADR 0054). */
async function latestRunSession(db: Database, decisionNumber: number) {
  const [run] = await db
    .select({ sessionId: factoryRuns.sessionId })
    .from(factoryRuns)
    .where(eq(factoryRuns.decisionNumber, decisionNumber))
    .orderBy(desc(factoryRuns.startedAt))
    .limit(1);
  return run?.sessionId;
}

/** The decision behind an ID and its initiative, if the decision is handed over. */
async function findHandedOver(db: Database, id: string) {
  const number = parseDecisionRef(id);
  if (number === null) return null;
  const [row] = await db
    .select({ decision: initiativeDecisions, initiative: initiatives })
    .from(initiativeDecisions)
    .innerJoin(initiatives, eq(initiatives.id, initiativeDecisions.initiativeId))
    .where(and(eq(initiativeDecisions.number, number), handedOver(db)));
  return row ?? null;
}

// One answer for every decision that is not handed over: one that does not
// exist, a "don't build", and one that a newer decision replaced.
const notFound = (id: string) =>
  new ToolError(
    `決定 ${id} は見つかりません。list_decisions で、いま受け取れる決定を確かめてください。`,
  );

// The answer to a write tool called with no key. A key that does not match never gets this far:
// the route refuses the whole request (ADR 0050).
const needsApiKey = () =>
  new ToolError(
    "このツールには API キーが必要です。MCP サーバーの登録で、Authorization: Bearer <API キー> のヘッダーを送ってください。",
  );

const handlers: Handlers = {
  async list_decisions(db, { locale }) {
    const rows = await db
      .select({
        decision: initiativeDecisions,
        initiative: initiatives,
        candidate: initiativeCandidates,
      })
      .from(initiativeDecisions)
      .innerJoin(initiatives, eq(initiatives.id, initiativeDecisions.initiativeId))
      .innerJoin(initiativeCandidates, eq(initiativeCandidates.id, initiativeDecisions.candidateId))
      .where(handedOver(db));

    const scored = rows.map(({ decision, initiative, candidate }) => ({
      id: decisionId(decision.number),
      // `handedOver` leaves out "don't build".
      conclusion: decision.conclusion as HandoffConclusion,
      subject: pick(locale, initiative.titleJa, initiative.titleEn),
      status: initiative.status,
      number: decision.number,
      score: riceScore(
        riceSchema.parse({
          reach: candidate.reach,
          impact: candidate.impact,
          confidence: candidate.confidence,
          effort: candidate.effort,
        }),
      ),
    }));
    // Best score first (ADR 0030). The newer decision wins a tie.
    scored.sort((a, b) => b.score - a.score || b.number - a.number);
    return {
      output: {
        decisions: scored.map(({ number: _number, score: _score, ...decision }, index) => ({
          ...decision,
          rank: index + 1,
        })),
      },
    };
  },

  async get_decision(db, { id, locale }) {
    const found = await findHandedOver(db, id);
    // The prompt was built and stored when the decision was made (ADR 0038).
    const prompt = found?.decision.prompt;
    if (found === null || prompt == null) throw notFound(id);
    const { decision, initiative } = found;
    // An agreed decision always has these: the API refuses to agree without a measurement, and a
    // decision other than "don't build" always has a day to judge.
    const measurement =
      initiative.measureEvent === null ||
      initiative.measureThresholdJa === null ||
      initiative.measureThresholdEn === null ||
      decision.judgedOn === null
        ? null
        : {
            event: initiative.measureEvent,
            threshold: pick(locale, initiative.measureThresholdJa, initiative.measureThresholdEn),
            judgedOn: decision.judgedOn,
          };
    return {
      output: {
        id: decisionId(decision.number),
        // `handedOver` leaves out "don't build".
        conclusion: decision.conclusion as HandoffConclusion,
        prompt,
        measurement,
      },
      // An agent that reads only the text gets the prompt, which already says how to measure.
      text: prompt,
    };
  },

  async search_signals(db, { query, decisionId: ref, locale }) {
    let ofInitiative;
    if (ref !== undefined) {
      const found = await findHandedOver(db, ref);
      if (found === null) throw notFound(ref);
      ofInitiative = inArray(
        signals.id,
        db
          .select({ id: evidence.signalId })
          .from(evidence)
          .where(eq(evidence.initiativeId, found.decision.initiativeId)),
      );
    }
    const quote = locale === "ja" ? signals.quoteJa : signals.quoteEn;
    // With no query, every signal behind the decision. The input schema makes sure that a
    // decision is given then, so this never lists every signal.
    const matches =
      query === undefined ? undefined : sql`instr(lower(${quote}), lower(${query})) > 0`;
    const rows = await db
      .select()
      .from(signals)
      .where(and(matches, ofInitiative))
      .orderBy(desc(signals.fetchedAt), signals.id)
      .limit(MAX_SIGNALS);
    return {
      output: {
        signals: rows.map((row) => ({
          kind: row.kind,
          quote: pick(locale, row.quoteJa, row.quoteEn),
          sourceLocation: row.sourceLocation,
          sourcePosition: row.sourcePosition,
          fetchedAt: row.fetchedAt.toISOString(),
        })),
      },
    };
  },

  async report_result(db, input, workspace) {
    const number = parseDecisionRef(input.decisionId);
    if (number === null) throw notFound(input.decisionId);
    const report = {
      decisionNumber: number,
      outcome: input.outcome,
      pullRequests: input.pullRequests ?? [],
      evidence: input.evidence ?? [],
      metrics: input.metrics ?? [],
      costUsd: input.costUsd ?? null,
      snapshots: input.snapshots ?? [],
      abandonedReason: input.abandonedReason ?? null,
    };
    // The same workspace sending the same report again during the same factory run is the same
    // row. A later run that reports the same thing (it updated the same pull request) gets a row
    // of its own, so that its time puts the result on that run (ADR 0054). The keys are in a
    // fixed order, so the JSON does not depend on how the caller ordered them. With no run, `run`
    // is left out of the JSON, so the ID is the same as before runs existed.
    const run = await latestRunSession(db, number);
    const id = await sha256Hex(JSON.stringify({ workspace, ...report, run }));
    // One statement: the row is added only if the decision is handed over at that moment, so a
    // decision that is replaced or reset in between never gets a result, and the foreign key never
    // fails.
    await db
      .insert(decisionResults)
      .select(
        db
          .select({
            id: sql<string>`${id}`.as("id"),
            decisionNumber: initiativeDecisions.number,
            workspace: sql<string>`${workspace}`.as("workspace"),
            outcome: sql<string>`${report.outcome}`.as("outcome"),
            pullRequests: sql<string>`${JSON.stringify(report.pullRequests)}`.as("pull_requests"),
            evidence: sql<string>`${JSON.stringify(report.evidence)}`.as("evidence"),
            snapshots: sql<string>`${JSON.stringify(report.snapshots)}`.as("snapshots"),
            metrics: sql<string>`${JSON.stringify(report.metrics)}`.as("metrics"),
            costUsd: sql<number | null>`${report.costUsd}`.as("cost_usd"),
            abandonedReason: sql<string | null>`${report.abandonedReason}`.as("abandoned_reason"),
            reportedAt: sql<number>`${Date.now()}`.as("reported_at"),
          })
          .from(initiativeDecisions)
          .innerJoin(initiatives, eq(initiatives.id, initiativeDecisions.initiativeId))
          .where(and(eq(initiativeDecisions.number, number), handedOver(db))),
      )
      .onConflictDoNothing();
    // Stored now or by an earlier call with the same report: either way the result is in. Nothing
    // stored means the decision is not handed over, which gets the same answer as the read tools.
    const [stored] = await db
      .select({ id: decisionResults.id })
      .from(decisionResults)
      .where(eq(decisionResults.id, id));
    if (stored === undefined) throw notFound(input.decisionId);
    return { output: { ok: true } };
  },

  // Only the caller's own results, and never "not found": an ID with no results gets an empty
  // list, so the answer says nothing about decisions that are not handed over (ADR 0049).
  async list_results(db, { decisionId: ref }, workspace) {
    let ofDecision;
    if (ref !== undefined) {
      // The schema already took only `LB-<number>`.
      ofDecision = eq(decisionResults.decisionNumber, parseDecisionRef(ref) ?? -1);
    }
    const rows = await db
      .select()
      .from(decisionResults)
      .where(and(eq(decisionResults.workspace, workspace), ofDecision))
      .orderBy(desc(decisionResults.reportedAt), decisionResults.id)
      .limit(MAX_RESULTS);
    return {
      output: {
        results: rows.map((row) => ({
          decisionId: decisionId(row.decisionNumber),
          outcome: row.outcome,
          pullRequests: row.pullRequests,
          evidence: row.evidence,
          metrics: row.metrics,
          costUsd: row.costUsd,
          snapshots: row.snapshots,
          abandonedReason: row.abandonedReason,
          reportedAt: row.reportedAt.toISOString(),
        })),
      },
    };
  },
};

export function createMcpServer(db: Database, caller: Caller): McpServer {
  const server = new McpServer({ name: "last-blackhole", version: "0.0.0" });
  for (const tool of mcpTools) {
    if (!tool.available) continue;
    // Each handler takes its own tool's input. The server has already parsed
    // the input with that tool's schema when it calls back.
    const handler = handlers[tool.name] as (
      db: Database,
      input: unknown,
      workspace?: string,
    ) => Promise<ToolResult<AvailableTool>>;
    // The one place that looks at `needsApiKey`: such a tool needs a workspace.
    const call = (input: unknown) => {
      if (!tool.needsApiKey) return handler(db, input);
      if (caller.kind !== "workspace") throw needsApiKey();
      return handler(db, input, caller.workspace);
    };
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.input,
        outputSchema: tool.output,
        annotations: { readOnlyHint: tool.access === "read" },
      },
      async (input: unknown) => {
        try {
          const { output, text } = await call(input);
          return {
            content: [{ type: "text" as const, text: text ?? JSON.stringify(output, null, 2) }],
            structuredContent: output,
          };
        } catch (error) {
          if (!(error instanceof ToolError)) throw error;
          return { content: [{ type: "text" as const, text: error.message }], isError: true };
        }
      },
    );
  }
  return server;
}
