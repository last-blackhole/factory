import { type Gate, gateSchema } from "@kfc/shared";
import { ApiError } from "@/fetcher.ts";

// What went wrong when adding a decision, read from the API's error answer.
export type DecideFailure =
  | { kind: "gate_not_passed"; gate: Gate | null }
  | { kind: "decision_conflict" }
  | { kind: "measurement_required" }
  | { kind: "invalid_candidate" }
  | { kind: "other" };

export function readDecideFailure(error: unknown): DecideFailure {
  if (!(error instanceof ApiError) || typeof error.body !== "object" || error.body === null) {
    return { kind: "other" };
  }
  const body = error.body as { error?: unknown; gate?: unknown };
  switch (body.error) {
    case "gate_not_passed": {
      const gate = gateSchema.safeParse(body.gate);
      return { kind: "gate_not_passed", gate: gate.success ? gate.data : null };
    }
    case "decision_conflict":
    case "measurement_required":
      return { kind: body.error };
    case "invalid_decision":
    case "invalid_candidate":
      return { kind: "invalid_candidate" };
    default:
      return { kind: "other" };
  }
}
