import * as z from "zod";

export const impactValues = [0.25, 0.5, 1, 2, 3] as const;

export const riceSchema = z.strictObject({
  // People reached per quarter.
  reach: z.int().min(0),
  // One literal per value, the same values as `impactValues`: `z.literal([...])` reaches the
  // OpenAPI document as its first value only. A test compares the document with `impactValues`.
  impact: z.union([z.literal(0.25), z.literal(0.5), z.literal(1), z.literal(2), z.literal(3)]),
  // More than 0, at most 1.
  confidence: z.number().gt(0).max(1),
  // Person-weeks. More than 0.
  effort: z.number().gt(0),
});
export type Rice = z.output<typeof riceSchema>;

// reach x impact x confidence / effort (ADR 0030, 0046). Never stored: computed on every read.
export const riceScore = ({ reach, impact, confidence, effort }: Rice): number =>
  (reach * impact * confidence) / effort;

// Scores are shown to one decimal place. Sort by the unrounded value.
export const formatScore = (score: number): string => score.toFixed(1);
