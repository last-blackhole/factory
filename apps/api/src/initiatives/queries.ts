import {
  decisionNumberHighWater,
  evidence,
  initiativeCandidates,
  initiativeDecisions,
  initiatives,
  signals,
} from "@kfc/db";
import {
  type Candidate,
  decisionId,
  gate,
  type InitiativeDecision,
  type InitiativeDetail,
  type InitiativeSummary,
  type Locale,
  riceSchema,
  riceScore,
} from "@kfc/shared";
import { desc, eq, inArray, max } from "drizzle-orm";
import { loadFactoryRuns } from "../runs/runs.ts";
import type { Database } from "../env.ts";
import { pick } from "../locale.ts";
import { groupInitiativeIds, toSignal } from "../signals/queries.ts";

type InitiativeRow = typeof initiatives.$inferSelect;
type CandidateRow = typeof initiativeCandidates.$inferSelect;
type DecisionRow = typeof initiativeDecisions.$inferSelect;

const toCandidate =
  (locale: Locale) =>
  (row: CandidateRow): Candidate => {
    const rice = riceSchema.parse({
      reach: row.reach,
      impact: row.impact,
      confidence: row.confidence,
      effort: row.effort,
    });
    return {
      id: row.id,
      approach: row.approach,
      title: pick(locale, row.titleJa, row.titleEn),
      summary: pick(locale, row.summaryJa, row.summaryEn),
      rice,
      score: riceScore(rice),
      planned: {
        navEntries: row.navEntries,
        concepts: row.concepts,
        settings: row.settings,
        operations: row.operations,
      },
      reuses: pick(locale, row.reusesJa, row.reusesEn),
    };
  };

const byScoreDescending = (a: Candidate, b: Candidate) => b.score - a.score;

const toUserStory = (row: InitiativeRow, locale: Locale) => {
  const persona = pick(locale, row.userStoryPersonaJa, row.userStoryPersonaEn);
  const job = pick(locale, row.userStoryJobJa, row.userStoryJobEn);
  const change = pick(locale, row.userStoryChangeJa, row.userStoryChangeEn);
  return persona !== null && job !== null && change !== null ? { persona, job, change } : null;
};

const toMeasurement = (row: InitiativeRow, locale: Locale) => {
  const threshold = pick(locale, row.measureThresholdJa, row.measureThresholdEn);
  return row.measureEvent !== null && threshold !== null
    ? { event: row.measureEvent, threshold }
    : null;
};

const toSummary = (
  row: InitiativeRow,
  candidates: Candidate[],
  evidenceCount: number,
  currentNumber: number | null,
  locale: Locale,
): InitiativeSummary => ({
  id: row.id,
  title: pick(locale, row.titleJa, row.titleEn),
  problem: pick(locale, row.problemJa, row.problemEn),
  status: row.status,
  score: candidates.length === 0 ? null : Math.max(...candidates.map((c) => c.score)),
  evidenceCount,
  gate: gate({
    userStory: toUserStory(row, locale),
    objective: pick(locale, row.objectiveJa, row.objectiveEn),
    keyResult: pick(locale, row.keyResultJa, row.keyResultEn),
    candidateCount: candidates.length,
    evidenceCount,
  }),
  decisionId: currentNumber === null ? null : decisionId(currentNumber),
});

const toDecision = (row: DecisionRow): InitiativeDecision => ({
  id: decisionId(row.number),
  initiativeId: row.initiativeId,
  conclusion: row.conclusion,
  candidateId: row.candidateId,
  reason: row.reason,
  scheduledOn: row.scheduledOn,
  judgedOn: row.judgedOn,
  decidedBy: row.decidedBy,
  decidedAt: row.decidedAt.toISOString(),
  prompt: row.prompt,
});

const groupBy = <T>(items: T[], key: (item: T) => string): Map<string, T[]> => {
  const grouped = new Map<string, T[]>();
  for (const item of items) grouped.set(key(item), [...(grouped.get(key(item)) ?? []), item]);
  return grouped;
};

// Every initiative in list order: the ones not yet agreed by score, best first and the ones
// without a candidate last; then the agreed ones, newest decision first (ADR 0030).
export const listInitiativeSummaries = async (
  db: Database,
  locale: Locale,
): Promise<InitiativeSummary[]> => {
  const [initiativeRows, candidateRows, links, current] = await db.batch([
    db.select().from(initiatives),
    db.select().from(initiativeCandidates),
    db.select({ initiativeId: evidence.initiativeId }).from(evidence),
    db
      .select({
        initiativeId: initiativeDecisions.initiativeId,
        number: max(initiativeDecisions.number),
      })
      .from(initiativeDecisions)
      .groupBy(initiativeDecisions.initiativeId),
  ]);
  const candidates = groupBy(candidateRows, (row) => row.initiativeId);
  const evidenceCounts = groupBy(links, (link) => link.initiativeId);
  const currentNumbers = new Map(current.map((row) => [row.initiativeId, row.number]));

  const entries = initiativeRows.map((row) => {
    const number = currentNumbers.get(row.id) ?? null;
    const own = (candidates.get(row.id) ?? []).map(toCandidate(locale));
    return {
      number,
      summary: toSummary(row, own, evidenceCounts.get(row.id)?.length ?? 0, number, locale),
    };
  });
  const agreed = entries.filter(({ summary }) => summary.status === "agreed");
  const undecided = entries.filter(({ summary }) => summary.status !== "agreed");
  const byId = (a: { summary: InitiativeSummary }, b: { summary: InitiativeSummary }) =>
    a.summary.id.localeCompare(b.summary.id);

  undecided.sort(
    (a, b) =>
      (b.summary.score ?? Number.NEGATIVE_INFINITY) -
        (a.summary.score ?? Number.NEGATIVE_INFINITY) || byId(a, b),
  );
  agreed.sort((a, b) => (b.number ?? 0) - (a.number ?? 0) || byId(a, b));
  return [...undecided, ...agreed].map(({ summary }) => summary);
};

// One initiative with its candidates (best first), evidence and current decision.
export const getInitiativeDetail = async (
  db: Database,
  id: string,
  locale: Locale,
  now: Date,
): Promise<InitiativeDetail | null> => {
  const linkedSignalIds = db
    .select({ id: evidence.signalId })
    .from(evidence)
    .where(eq(evidence.initiativeId, id));
  const [[row], candidateRows, signalRows, links, [decisionRow]] = await db.batch([
    db.select().from(initiatives).where(eq(initiatives.id, id)),
    db.select().from(initiativeCandidates).where(eq(initiativeCandidates.initiativeId, id)),
    db
      .select()
      .from(signals)
      .where(inArray(signals.id, linkedSignalIds))
      .orderBy(desc(signals.fetchedAt), signals.id),
    db
      .select({ signalId: evidence.signalId, initiativeId: evidence.initiativeId })
      .from(evidence)
      .where(inArray(evidence.signalId, linkedSignalIds))
      .orderBy(evidence.initiativeId),
    db
      .select()
      .from(initiativeDecisions)
      .where(eq(initiativeDecisions.initiativeId, id))
      .orderBy(desc(initiativeDecisions.number))
      .limit(1),
  ]);
  if (row === undefined) return null;

  const candidates = candidateRows.map(toCandidate(locale)).sort(byScoreDescending);
  const initiativeIds = groupInitiativeIds(links);
  return {
    ...toSummary(row, candidates, signalRows.length, decisionRow?.number ?? null, locale),
    userStory: toUserStory(row, locale),
    objective: pick(locale, row.objectiveJa, row.objectiveEn),
    keyResult: pick(locale, row.keyResultJa, row.keyResultEn),
    measurement: toMeasurement(row, locale),
    baseline: {
      navEntries: row.baselineNavEntries,
      concepts: row.baselineConcepts,
      settings: row.baselineSettings,
      operations: row.baselineOperations,
    },
    candidates,
    evidence: signalRows.map((signal) =>
      toSignal(signal, initiativeIds.get(signal.id) ?? [], locale),
    ),
    decision: decisionRow === undefined ? null : toDecision(decisionRow),
    runs: decisionRow === undefined ? [] : await loadFactoryRuns(db, decisionRow.number, now),
  };
};

// The number the next decision will get: the largest one ever given, plus 1. The demo reset deletes
// decisions, so the largest number it has deleted counts too. A number is never given twice.
export const nextDecisionNumber = async (db: Database): Promise<number> => {
  const [[kept], [deleted]] = await db.batch([
    db.select({ last: max(initiativeDecisions.number) }).from(initiativeDecisions),
    db.select({ last: max(decisionNumberHighWater.last) }).from(decisionNumberHighWater),
  ]);
  return Math.max(kept?.last ?? 0, deleted?.last ?? 0) + 1;
};

// The two ways the database refuses a number: a decision holds it, or a deleted decision held it
// (the trigger in migration 0005).
const isNumberCollision = (error: unknown): boolean => {
  for (let current = error; current instanceof Error; current = current.cause) {
    if (
      /UNIQUE constraint failed: initiative_decisions\.number|decision number already used/.test(
        current.message,
      )
    ) {
      return true;
    }
  }
  return false;
};

// Adds the decision and sets the initiative to "agreed" in one batch, so one never exists without
// the other. Returns false when the number can no longer be given: another decision took it first,
// or a reset deleted a decision with it after the caller read it (`nextDecisionNumber` and this
// function are separate round trips).
export const addDecision = async (
  db: Database,
  number: number,
  decision: InitiativeDecision,
): Promise<boolean> => {
  try {
    await db.batch([
      db.insert(initiativeDecisions).values({
        number,
        initiativeId: decision.initiativeId,
        candidateId: decision.candidateId,
        conclusion: decision.conclusion,
        reason: decision.reason,
        scheduledOn: decision.scheduledOn,
        judgedOn: decision.judgedOn,
        decidedBy: decision.decidedBy,
        decidedAt: new Date(decision.decidedAt),
        prompt: decision.prompt,
      }),
      db
        .update(initiatives)
        .set({ status: "agreed" })
        .where(eq(initiatives.id, decision.initiativeId)),
    ]);
    return true;
  } catch (error) {
    if (isNumberCollision(error)) return false;
    throw error;
  }
};
