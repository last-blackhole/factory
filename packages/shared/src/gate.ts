import * as z from "zod";

export const gateSchema = z
  .strictObject({
    userStory: z.boolean(),
    alignment: z.boolean(),
    reuse: z.boolean(),
    evidence: z.boolean(),
  })
  .meta({ id: "Gate" });
export type Gate = z.output<typeof gateSchema>;

export type GateInput = {
  userStory: { persona: string; job: string; change: string } | null;
  objective: string | null;
  keyResult: string | null;
  candidateCount: number;
  evidenceCount: number;
};

const written = (value: string | null): boolean => value !== null && value.trim() !== "";

// The four checks before an initiative can be agreed (ADR 0031). The conditions are provisional:
// see docs/design/signals-and-decision-room.md section 4.
export const gate = (input: GateInput): Gate => ({
  userStory:
    input.userStory !== null &&
    written(input.userStory.persona) &&
    written(input.userStory.job) &&
    written(input.userStory.change),
  alignment: written(input.objective) && written(input.keyResult),
  reuse: input.candidateCount >= 1,
  evidence: input.evidenceCount >= 1,
});

export const gatePassed = (result: Gate): boolean => Object.values(result).every(Boolean);
