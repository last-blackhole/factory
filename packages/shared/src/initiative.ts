import * as z from "zod";
import { candidateApproachSchema, conclusionSchema } from "./conclusion.ts";
import { factoryRunSchema } from "./factory-run.ts";
import { gateSchema } from "./gate.ts";
import { riceSchema } from "./rice.ts";
import { localeSchema } from "./locale.ts";
import { signalSchema } from "./signal.ts";

export const initiativeStatuses = ["proposed", "in_review", "agreed", "re_review"] as const;
export const initiativeStatusSchema = z.enum(initiativeStatuses);
export type InitiativeStatus = z.output<typeof initiativeStatusSchema>;

// What the user has to remember (ADR 0032).
export const impactCountsSchema = z
  .strictObject({
    navEntries: z.int().min(0),
    concepts: z.int().min(0),
    settings: z.int().min(0),
    operations: z.int().min(0),
  })
  .meta({ id: "ImpactCounts" });
export type ImpactCounts = z.output<typeof impactCountsSchema>;

// One way to solve an initiative's problem. "Don't build" is never a candidate (ADR 0046).
export const candidateSchema = z
  .strictObject({
    id: z.string(),
    approach: candidateApproachSchema,
    title: z.string(),
    summary: z.string(),
    rice: riceSchema,
    // Computed by the API on every read, unrounded.
    score: z.number(),
    // The counts after the plan.
    planned: impactCountsSchema,
    // The existing thing this reuses.
    reuses: z.string().nullable(),
  })
  .meta({ id: "Candidate" });
export type Candidate = z.output<typeof candidateSchema>;

const summaryShape = {
  id: z.string(),
  title: z.string(),
  problem: z.string(),
  status: initiativeStatusSchema,
  // The best candidate's score. Null when there is no candidate.
  score: z.number().nullable(),
  evidenceCount: z.int().min(0),
  gate: gateSchema,
  // The current decision, e.g. "LB-3".
  decisionId: z.string().nullable(),
};
export const initiativeSummarySchema = z
  .strictObject(summaryShape)
  .meta({ id: "InitiativeSummary" });
export type InitiativeSummary = z.output<typeof initiativeSummarySchema>;

// The id of a decision: "LB-" plus its number.
export const decisionId = (number: number): string => `LB-${number}`;

// A decision about an initiative. Only ever added.
export const initiativeDecisionSchema = z
  .strictObject({
    id: z.string(),
    initiativeId: z.string(),
    conclusion: conclusionSchema,
    candidateId: z.string().nullable(),
    reason: z.string(),
    // The agreed schedule (YYYY-MM-DD).
    scheduledOn: z.iso.date().nullable(),
    // The day to judge the outcome (YYYY-MM-DD).
    judgedOn: z.iso.date().nullable(),
    decidedBy: z.string(),
    decidedAt: z.iso.datetime(),
    // The prompt that was handed over. Null for "don't build".
    prompt: z.string().nullable(),
  })
  .meta({ id: "InitiativeDecision" });
export type InitiativeDecision = z.output<typeof initiativeDecisionSchema>;

export const initiativeDetailSchema = z
  .strictObject({
    ...summaryShape,
    userStory: z
      .strictObject({ persona: z.string(), job: z.string(), change: z.string() })
      .nullable(),
    objective: z.string().nullable(),
    keyResult: z.string().nullable(),
    measurement: z.strictObject({ event: z.string(), threshold: z.string() }).nullable(),
    // The counts now.
    baseline: impactCountsSchema,
    // Highest score first.
    candidates: z.array(candidateSchema),
    evidence: z.array(signalSchema),
    // The current decision: the one with the largest number.
    decision: initiativeDecisionSchema.nullable(),
    // The factory sessions started for the current decision, newest first (ADR 0054).
    runs: z.array(factoryRunSchema),
  })
  .meta({ id: "InitiativeDetail" });
export type InitiativeDetail = z.output<typeof initiativeDetailSchema>;

const reasonSchema = z.string().trim().min(1).max(4000);
const decidedBySchema = z.string().trim().min(1).max(100);

// What the screen sends. The conclusion is never sent: the API derives it from `choice`.
// `locale` is the language the prompt is written in.
export const newInitiativeDecisionSchema = z
  .discriminatedUnion("choice", [
    z.strictObject({
      choice: z.literal("dont_build"),
      reason: reasonSchema,
      decidedBy: decidedBySchema,
      locale: localeSchema,
    }),
    z.strictObject({
      choice: z.enum(["adopt", "trial"]),
      candidateId: z.string().trim().min(1),
      scheduledOn: z.iso.date(),
      judgedOn: z.iso.date(),
      reason: reasonSchema,
      decidedBy: decidedBySchema,
      locale: localeSchema,
    }),
  ])
  .refine((input) => input.choice === "dont_build" || input.judgedOn >= input.scheduledOn, {
    error: "judgedOn must not be before scheduledOn",
    path: ["judgedOn"],
  })
  .meta({ id: "NewInitiativeDecision" });
export type NewInitiativeDecision = z.output<typeof newInitiativeDecisionSchema>;
