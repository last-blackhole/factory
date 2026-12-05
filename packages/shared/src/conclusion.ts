import * as z from "zod";

export const conclusions = ["build", "reuse", "merge", "trial", "dont_build"] as const;
export const conclusionSchema = z.enum(conclusions);
export type Conclusion = z.output<typeof conclusionSchema>;

export const candidateApproaches = ["extend", "replace", "add"] as const;
export const candidateApproachSchema = z.enum(candidateApproaches);
export type CandidateApproach = z.output<typeof candidateApproachSchema>;

export const approachLabels = {
  extend: "既存を拡張する",
  replace: "置き換える",
  add: "新しく追加する",
} as const satisfies Record<CandidateApproach, string>;

export const conclusionLabels = {
  build: "作る",
  reuse: "既存を活かす",
  merge: "統合する",
  trial: "小さく試す",
  dont_build: "作らない",
} as const satisfies Record<Conclusion, string>;

export type ConclusionInput =
  | { choice: "dont_build" }
  | { choice: "adopt" | "trial"; approach: CandidateApproach };

const adoptedConclusion = {
  extend: "reuse",
  replace: "merge",
  add: "build",
} as const satisfies Record<CandidateApproach, Conclusion>;

// The only place that turns a choice and an approach into a conclusion (ADR 0032).
// Clients never send a conclusion.
export const concludeDecision = (input: ConclusionInput): Conclusion => {
  if (input.choice === "dont_build") return "dont_build";
  if (input.choice === "trial") return "trial";
  return adoptedConclusion[input.approach];
};
