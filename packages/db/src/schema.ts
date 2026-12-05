import { sql } from "drizzle-orm";
import {
  check,
  foreignKey,
  index,
  integer,
  real,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

// A provisional table that proves the path from the web app to D1 (ADR 0040).
// It is not the Ledger: that will be `trajectory_events` (ADR 0035), and
// decisions will take the shape in ADR 0031. Replace this table then.
// Rows are only ever added, never updated or deleted.
export const decisions = sqliteTable(
  "decisions",
  {
    id: text("id").primaryKey(),
    decidedAt: integer("decided_at", { mode: "timestamp_ms" }).notNull(),
    kind: text("kind", { enum: ["built", "not_built", "removed"] }).notNull(),
    subject: text("subject").notNull(),
    reason: text("reason").notNull(),
    outcomeRef: text("outcome_ref").notNull(),
    hypothesisId: text("hypothesis_id"),
    decidedBy: text("decided_by").notNull(),
  },
  (table) => [
    index("decisions_decided_at_idx").on(table.decidedAt),
    index("decisions_hypothesis_id_idx").on(table.hypothesisId),
  ],
);

// Signals and Decision room (docs/design/physical-design.md). Scores, ranks, evidence counts and
// Gate results are never stored: the API computes them on every read.

// A voice: a quote with where it came from (ADR 0029).
export const signals = sqliteTable(
  "signals",
  {
    id: text("id").primaryKey(),
    kind: text("kind", {
      enum: ["deal", "interview", "inquiry", "usage", "competitor", "survey"],
    }).notNull(),
    quoteJa: text("quote_ja").notNull(),
    quoteEn: text("quote_en").notNull(),
    sourceLocation: text("source_location").notNull(),
    sourcePosition: text("source_position").notNull(),
    fetchedAt: integer("fetched_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("signals_source_unq").on(table.kind, table.sourceLocation, table.sourcePosition),
    index("signals_fetched_at_idx").on(table.fetchedAt),
    check(
      "signals_kind_check",
      sql`${table.kind} IN ('deal', 'interview', 'inquiry', 'usage', 'competitor', 'survey')`,
    ),
    check(
      "signals_not_blank_check",
      sql`length(trim(${table.quoteJa})) > 0
        AND length(trim(${table.quoteEn})) > 0
        AND length(trim(${table.sourceLocation})) > 0
        AND length(trim(${table.sourcePosition})) > 0`,
    ),
  ],
);

export const initiatives = sqliteTable(
  "initiatives",
  {
    id: text("id").primaryKey(),
    titleJa: text("title_ja").notNull(),
    titleEn: text("title_en").notNull(),
    problemJa: text("problem_ja").notNull(),
    problemEn: text("problem_en").notNull(),
    status: text("status", { enum: ["proposed", "in_review", "agreed", "re_review"] })
      .notNull()
      .default("proposed"),
    userStoryPersonaJa: text("user_story_persona_ja"),
    userStoryPersonaEn: text("user_story_persona_en"),
    userStoryJobJa: text("user_story_job_ja"),
    userStoryJobEn: text("user_story_job_en"),
    userStoryChangeJa: text("user_story_change_ja"),
    userStoryChangeEn: text("user_story_change_en"),
    objectiveJa: text("objective_ja"),
    objectiveEn: text("objective_en"),
    keyResultJa: text("key_result_ja"),
    keyResultEn: text("key_result_en"),
    // The name of the behavior event. Not translated.
    measureEvent: text("measure_event"),
    measureThresholdJa: text("measure_threshold_ja"),
    measureThresholdEn: text("measure_threshold_en"),
    baselineNavEntries: integer("baseline_nav_entries").notNull(),
    baselineConcepts: integer("baseline_concepts").notNull(),
    baselineSettings: integer("baseline_settings").notNull(),
    baselineOperations: integer("baseline_operations").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    check(
      "initiatives_status_check",
      sql`${table.status} IN ('proposed', 'in_review', 'agreed', 're_review')`,
    ),
    check(
      "initiatives_user_story_check",
      sql`(${table.userStoryPersonaJa} IS NULL) = (${table.userStoryPersonaEn} IS NULL)
        AND (${table.userStoryPersonaJa} IS NULL) = (${table.userStoryJobJa} IS NULL)
        AND (${table.userStoryPersonaJa} IS NULL) = (${table.userStoryJobEn} IS NULL)
        AND (${table.userStoryPersonaJa} IS NULL) = (${table.userStoryChangeJa} IS NULL)
        AND (${table.userStoryPersonaJa} IS NULL) = (${table.userStoryChangeEn} IS NULL)`,
    ),
    check(
      "initiatives_alignment_check",
      sql`(${table.objectiveJa} IS NULL) = (${table.objectiveEn} IS NULL)
        AND (${table.keyResultJa} IS NULL) = (${table.keyResultEn} IS NULL)
        AND (${table.keyResultJa} IS NULL OR ${table.objectiveJa} IS NOT NULL)`,
    ),
    check(
      "initiatives_measure_check",
      sql`(${table.measureEvent} IS NULL) = (${table.measureThresholdJa} IS NULL)
        AND (${table.measureEvent} IS NULL) = (${table.measureThresholdEn} IS NULL)`,
    ),
    check(
      "initiatives_baseline_check",
      sql`${table.baselineNavEntries} >= 0 AND ${table.baselineConcepts} >= 0
        AND ${table.baselineSettings} >= 0 AND ${table.baselineOperations} >= 0`,
    ),
    check(
      "initiatives_not_blank_check",
      sql`length(trim(${table.titleJa})) > 0
        AND length(trim(${table.titleEn})) > 0
        AND length(trim(${table.problemJa})) > 0
        AND length(trim(${table.problemEn})) > 0
        AND length(trim(${table.userStoryPersonaJa})) > 0
        AND length(trim(${table.userStoryPersonaEn})) > 0
        AND length(trim(${table.userStoryJobJa})) > 0
        AND length(trim(${table.userStoryJobEn})) > 0
        AND length(trim(${table.userStoryChangeJa})) > 0
        AND length(trim(${table.userStoryChangeEn})) > 0
        AND length(trim(${table.objectiveJa})) > 0
        AND length(trim(${table.objectiveEn})) > 0
        AND length(trim(${table.keyResultJa})) > 0
        AND length(trim(${table.keyResultEn})) > 0
        AND length(trim(${table.measureEvent})) > 0
        AND length(trim(${table.measureThresholdJa})) > 0
        AND length(trim(${table.measureThresholdEn})) > 0`,
    ),
  ],
);

// Links a signal to an initiative.
export const evidence = sqliteTable(
  "evidence",
  {
    id: text("id").primaryKey(),
    signalId: text("signal_id")
      .notNull()
      .references(() => signals.id),
    initiativeId: text("initiative_id")
      .notNull()
      .references(() => initiatives.id),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("evidence_signal_initiative_unq").on(table.signalId, table.initiativeId),
    index("evidence_initiative_id_idx").on(table.initiativeId),
  ],
);

// One way to solve an initiative (ADR 0046). "Don't build" is never a candidate.
export const initiativeCandidates = sqliteTable(
  "initiative_candidates",
  {
    id: text("id").primaryKey(),
    initiativeId: text("initiative_id")
      .notNull()
      .references(() => initiatives.id),
    approach: text("approach", { enum: ["extend", "replace", "add"] }).notNull(),
    titleJa: text("title_ja").notNull(),
    titleEn: text("title_en").notNull(),
    summaryJa: text("summary_ja").notNull(),
    summaryEn: text("summary_en").notNull(),
    reach: integer("reach").notNull(),
    impact: real("impact").notNull(),
    confidence: real("confidence").notNull(),
    effort: real("effort").notNull(),
    navEntries: integer("nav_entries").notNull(),
    concepts: integer("concepts").notNull(),
    settings: integer("settings").notNull(),
    operations: integer("operations").notNull(),
    reusesJa: text("reuses_ja"),
    reusesEn: text("reuses_en"),
  },
  (table) => [
    // The target of the composite foreign key from decisions.
    uniqueIndex("initiative_candidates_initiative_id_unq").on(table.initiativeId, table.id),
    check(
      "initiative_candidates_approach_check",
      sql`${table.approach} IN ('extend', 'replace', 'add')`,
    ),
    check(
      "initiative_candidates_rice_check",
      sql`${table.reach} >= 0 AND ${table.impact} IN (0.25, 0.5, 1, 2, 3)
        AND ${table.confidence} > 0 AND ${table.confidence} <= 1 AND ${table.effort} > 0`,
    ),
    check(
      "initiative_candidates_counts_check",
      sql`${table.navEntries} >= 0 AND ${table.concepts} >= 0
        AND ${table.settings} >= 0 AND ${table.operations} >= 0`,
    ),
    check(
      "initiative_candidates_not_blank_check",
      sql`length(trim(${table.titleJa})) > 0
        AND length(trim(${table.titleEn})) > 0
        AND length(trim(${table.summaryJa})) > 0
        AND length(trim(${table.summaryEn})) > 0
        AND length(trim(${table.reusesJa})) > 0
        AND length(trim(${table.reusesEn})) > 0`,
    ),

    check(
      "initiative_candidates_reuses_check",
      sql`(${table.reusesJa} IS NULL) = (${table.reusesEn} IS NULL)`,
    ),
  ],
);

// A decision about an initiative. Only ever added. The current one has the largest number.
// The largest number among the deleted decisions. A number is the public id of a decision
// (`LB-<number>`): it is written in pull request titles and held by MCP clients, so it must never
// come to mean another decision. One row, with id 1. Triggers on `initiative_decisions` write it on
// every delete and refuse an insert at or below it (migration 0005). Drizzle does not model
// triggers, so they exist only in that migration.
export const decisionNumberHighWater = sqliteTable("decision_number_high_water", {
  id: integer("id").primaryKey(),
  last: integer("last").notNull(),
});

export const initiativeDecisions = sqliteTable(
  "initiative_decisions",
  {
    number: integer("number").primaryKey(),
    initiativeId: text("initiative_id")
      .notNull()
      .references(() => initiatives.id),
    candidateId: text("candidate_id"),
    conclusion: text("conclusion", {
      enum: ["build", "reuse", "merge", "trial", "dont_build"],
    }).notNull(),
    reason: text("reason").notNull(),
    scheduledOn: text("scheduled_on"),
    judgedOn: text("judged_on"),
    decidedBy: text("decided_by").notNull(),
    decidedAt: integer("decided_at", { mode: "timestamp_ms" }).notNull(),
    prompt: text("prompt"),
  },
  (table) => [
    // The chosen candidate must belong to the same initiative. Not checked when it is NULL.
    foreignKey({
      columns: [table.initiativeId, table.candidateId],
      foreignColumns: [initiativeCandidates.initiativeId, initiativeCandidates.id],
    }),
    index("initiative_decisions_initiative_id_idx").on(table.initiativeId, table.number),
    check(
      "initiative_decisions_conclusion_check",
      sql`${table.conclusion} IN ('build', 'reuse', 'merge', 'trial', 'dont_build')`,
    ),
    check(
      "initiative_decisions_dont_build_check",
      sql`(${table.conclusion} = 'dont_build') = (${table.candidateId} IS NULL)
        AND (${table.conclusion} = 'dont_build') = (${table.scheduledOn} IS NULL)
        AND (${table.conclusion} = 'dont_build') = (${table.judgedOn} IS NULL)`,
    ),
    check(
      "initiative_decisions_prompt_check",
      sql`${table.conclusion} = 'dont_build' OR ${table.prompt} IS NOT NULL`,
    ),
    check(
      "initiative_decisions_dates_check",
      sql`${table.scheduledOn} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
        AND ${table.judgedOn} GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
        AND ${table.judgedOn} >= ${table.scheduledOn}`,
    ),
    check(
      "initiative_decisions_not_blank_check",
      sql`length(trim(${table.reason})) > 0 AND length(trim(${table.decidedBy})) > 0
        AND length(trim(${table.prompt})) > 0`,
    ),
  ],
);

// The API keys of the handoff MCP server, one row per key (ADR 0050). A workspace may have several.
// Only the hash is stored; the key itself is shown once, when it is issued. Revoking a key is
// deleting its row.
export const mcpApiKeys = sqliteTable(
  "mcp_api_keys",
  {
    // Lowercase hex SHA-256 of the whole key.
    keyHash: text("key_hash").primaryKey(),
    workspace: text("workspace").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [check("mcp_api_keys_not_blank_check", sql`length(trim(${table.workspace})) > 0`)],
);

// What a coding agent returned for a decision through `report_result` (ADR 0038). The result is
// stored with the decision, not as a Trajectory event (ADR 0035). Rows are only ever added.
export const decisionResults = sqliteTable(
  "decision_results",
  {
    // Lowercase hex SHA-256 of the workspace, the report and the factory run that was latest when
    // it came (ADR 0054), so that the same workspace sending the same report again during one run
    // converges to one row, and a later run reporting the same thing gets a row of its own.
    id: text("id").primaryKey(),
    decisionNumber: integer("decision_number")
      .notNull()
      .references(() => initiativeDecisions.number),
    workspace: text("workspace").notNull(),
    outcome: text("outcome", { enum: ["completed", "abandoned"] }).notNull(),
    pullRequests: text("pull_requests", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    evidence: text("evidence", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    snapshots: text("snapshots", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    metrics: text("metrics", { mode: "json" })
      .$type<{ name: string; value: number }[]>()
      .notNull()
      .default(sql`'[]'`),
    costUsd: real("cost_usd"),
    abandonedReason: text("abandoned_reason"),
    reportedAt: integer("reported_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("decision_results_decision_number_idx").on(table.decisionNumber),
    check("decision_results_outcome_check", sql`${table.outcome} IN ('completed', 'abandoned')`),
    check("decision_results_cost_check", sql`${table.costUsd} >= 0`),
    check(
      "decision_results_abandoned_check",
      sql`(${table.outcome} = 'abandoned') = (${table.abandonedReason} IS NOT NULL)
        AND (${table.abandonedReason} IS NULL OR length(trim(${table.abandonedReason})) > 0)`,
    ),
    check("decision_results_not_blank_check", sql`length(trim(${table.workspace})) > 0`),
  ],
);

// What people did in Last Blackhole itself (ADR 0013). Gate B counts these by name and time
// (ADR 0036). Rows are only ever added, never updated or deleted.
export const behaviorEvents = sqliteTable(
  "behavior_events",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    actor: text("actor", { enum: ["simulated", "real"] }).notNull(),
    sessionId: text("session_id").notNull(),
    // When the API received it. The screen's clock is not trusted.
    occurredAt: integer("occurred_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("behavior_events_name_occurred_at_idx").on(table.name, table.occurredAt),
    check("behavior_events_actor_check", sql`${table.actor} IN ('simulated', 'real')`),
    check("behavior_events_not_blank_check", sql`length(trim(${table.name})) > 0`),
  ],
);

// A factory session that the decision screen started as a Claude Code routine (ADR 0054). Only the
// facts of the start are stored. Whether it is still running, came back, or went silent is derived
// on read from `decision_results`, so it never goes stale. Rows are only ever added.
export const factoryRuns = sqliteTable(
  "factory_runs",
  {
    // `claude_code_session_id` from the routine's fire response.
    sessionId: text("session_id").primaryKey(),
    decisionNumber: integer("decision_number")
      .notNull()
      .references(() => initiativeDecisions.number),
    sessionUrl: text("session_url").notNull(),
    startedAt: integer("started_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [index("factory_runs_decision_number_idx").on(table.decisionNumber, table.startedAt)],
);
