import {
  buildPrompt,
  type Candidate,
  concludeDecision,
  decisionId,
  type Gate,
  gatePassed,
  type InitiativeDecision,
  type NewInitiativeDecision,
} from "@kfc/shared";
import type { Database } from "../env.ts";
import { addDecision, getInitiativeDetail, nextDecisionNumber } from "./queries.ts";

export type DecideResult =
  | { ok: true; decision: InitiativeDecision }
  | { ok: false; error: "initiative_not_found" }
  | { ok: false; error: "invalid_candidate" }
  | { ok: false; error: "measurement_required" }
  | { ok: false; error: "gate_not_passed"; gate: Gate }
  | { ok: false; error: "decision_conflict" };

// The use case "add a decision": read, judge with the domain functions, write. It never touches
// HTTP, so a caller other than a route (MCP, an agent) can call it as it is. The time comes in as
// an argument so tests can fix it.
export const decide = async (
  db: Database,
  initiativeId: string,
  input: NewInitiativeDecision,
  now: Date,
): Promise<DecideResult> => {
  const initiative = await getInitiativeDetail(db, initiativeId, input.locale, now);
  if (initiative === null) return { ok: false, error: "initiative_not_found" };

  let chosen: Candidate | undefined;
  if (input.choice !== "dont_build") {
    chosen = initiative.candidates.find((candidate) => candidate.id === input.candidateId);
    if (chosen === undefined) return { ok: false, error: "invalid_candidate" };
    if (initiative.measurement === null) return { ok: false, error: "measurement_required" };
  }
  if (!gatePassed(initiative.gate)) {
    return { ok: false, error: "gate_not_passed", gate: initiative.gate };
  }

  // The number is fixed before the prompt is built, because the prompt carries the id.
  const number = await nextDecisionNumber(db);
  const common = {
    id: decisionId(number),
    initiativeId,
    reason: input.reason,
    decidedBy: input.decidedBy,
    decidedAt: now.toISOString(),
  };

  let decision: InitiativeDecision;
  if (input.choice === "dont_build" || chosen === undefined) {
    decision = {
      ...common,
      conclusion: "dont_build",
      candidateId: null,
      scheduledOn: null,
      judgedOn: null,
      prompt: null,
    };
  } else {
    const withoutPrompt = {
      ...common,
      conclusion: concludeDecision({ choice: input.choice, approach: chosen.approach }),
      candidateId: chosen.id,
      scheduledOn: input.scheduledOn,
      judgedOn: input.judgedOn,
    };
    decision = {
      ...withoutPrompt,
      prompt: buildPrompt({
        decision: withoutPrompt,
        initiative,
        candidate: chosen,
        locale: input.locale,
      }),
    };
  }

  if (!(await addDecision(db, number, decision))) return { ok: false, error: "decision_conflict" };
  return { ok: true, decision };
};
