import { describe, expect, test } from "bun:test";
import { newInitiativeDecisionSchema } from "./initiative.ts";
import { riceSchema } from "./rice.ts";
import { signalSchema } from "./signal.ts";

const adopt = {
  choice: "adopt",
  candidateId: "c1",
  scheduledOn: "2026-12-19",
  judgedOn: "2027-01-16",
  reason: "根拠が 3 件ある",
  decidedBy: "taiki",
  locale: "ja",
};

describe("newInitiativeDecisionSchema", () => {
  test("accepts adopting, trying and not building", () => {
    expect(newInitiativeDecisionSchema.safeParse(adopt).success).toBe(true);
    expect(newInitiativeDecisionSchema.safeParse({ ...adopt, choice: "trial" }).success).toBe(true);
    const dontBuild = {
      choice: "dont_build",
      reason: "効果が見えない",
      decidedBy: "taiki",
      locale: "en",
    };
    expect(newInitiativeDecisionSchema.safeParse(dontBuild).success).toBe(true);
  });

  test("rejects a candidate or dates on not building, so it cannot be sent", () => {
    const withCandidate = {
      choice: "dont_build",
      reason: "r",
      decidedBy: "d",
      locale: "ja",
      candidateId: "c1",
    };
    expect(newInitiativeDecisionSchema.safeParse(withCandidate).success).toBe(false);
  });

  test("rejects adopting without a candidate or dates", () => {
    const { candidateId: _candidateId, ...withoutCandidate } = adopt;
    expect(newInitiativeDecisionSchema.safeParse(withoutCandidate).success).toBe(false);
    const { scheduledOn: _scheduledOn, ...withoutDate } = adopt;
    expect(newInitiativeDecisionSchema.safeParse(withoutDate).success).toBe(false);
  });

  test("rejects a conclusion sent by the client", () => {
    expect(newInitiativeDecisionSchema.safeParse({ ...adopt, conclusion: "build" }).success).toBe(
      false,
    );
  });

  test("rejects a bad date and a judging day before the schedule", () => {
    expect(newInitiativeDecisionSchema.safeParse({ ...adopt, scheduledOn: "12/19" }).success).toBe(
      false,
    );
    expect(
      newInitiativeDecisionSchema.safeParse({ ...adopt, judgedOn: "2026-12-18" }).success,
    ).toBe(false);
    expect(
      newInitiativeDecisionSchema.safeParse({ ...adopt, judgedOn: "2026-12-19" }).success,
    ).toBe(true);
  });

  test("requires a known locale", () => {
    const { locale: _locale, ...withoutLocale } = adopt;
    expect(newInitiativeDecisionSchema.safeParse(withoutLocale).success).toBe(false);
    expect(newInitiativeDecisionSchema.safeParse({ ...adopt, locale: "fr" }).success).toBe(false);
  });

  test("rejects a blank reason or decider", () => {
    expect(newInitiativeDecisionSchema.safeParse({ ...adopt, reason: "  " }).success).toBe(false);
    expect(newInitiativeDecisionSchema.safeParse({ ...adopt, decidedBy: "" }).success).toBe(false);
  });
});

describe("riceSchema", () => {
  const rice = { reach: 120, impact: 2, confidence: 0.8, effort: 2 };

  test("accepts the allowed values", () => {
    expect(riceSchema.safeParse(rice).success).toBe(true);
  });

  test("rejects values out of range", () => {
    expect(riceSchema.safeParse({ ...rice, impact: 4 }).success).toBe(false);
    expect(riceSchema.safeParse({ ...rice, confidence: 0 }).success).toBe(false);
    expect(riceSchema.safeParse({ ...rice, confidence: 1.1 }).success).toBe(false);
    expect(riceSchema.safeParse({ ...rice, effort: 0 }).success).toBe(false);
    expect(riceSchema.safeParse({ ...rice, reach: -1 }).success).toBe(false);
  });
});

describe("signalSchema", () => {
  const signal = {
    id: "s1",
    kind: "inquiry",
    quote: "承認ボタンが見つからない",
    source: {
      location: "slack:#support",
      position: "スレッド 3 件目",
      fetchedAt: "2026-12-01T03:00:00.000Z",
    },
    initiativeIds: [],
  };

  test("accepts a signal with its source and no initiative", () => {
    expect(signalSchema.safeParse(signal).success).toBe(true);
  });

  test("rejects a signal without a source part", () => {
    const { position: _position, ...source } = signal.source;
    expect(signalSchema.safeParse({ ...signal, source }).success).toBe(false);
  });
});
