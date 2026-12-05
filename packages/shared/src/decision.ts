import * as z from "zod";

// One row of the provisional `decisions` table (ADR 0040): what was decided
// and why. Rows are only ever added.
export const decisionKinds = ["built", "not_built", "removed"] as const;

export const decisionKindSchema = z.enum(decisionKinds);
export type DecisionKind = z.output<typeof decisionKindSchema>;

export const newDecisionSchema = z.object({
  kind: decisionKindSchema,
  // What the decision is about, e.g. a feature or an intervention.
  subject: z.string().trim().min(1).max(200),
  // Why it was decided.
  reason: z.string().trim().min(1).max(4000),
  // Where on the outcome tree this connects to.
  outcomeRef: z.string().trim().min(1).max(200),
  // The hypothesis file this belongs to, if any (ADR 0014).
  hypothesisId: z.string().trim().min(1).max(200).nullable().default(null),
  // Who decided: a person or an agent (runner) name.
  decidedBy: z.string().trim().min(1).max(100),
});
export type NewDecision = z.output<typeof newDecisionSchema>;

export const decisionSchema = newDecisionSchema.extend({
  id: z.string(),
  decidedAt: z.iso.datetime(),
});
export type Decision = z.output<typeof decisionSchema>;
