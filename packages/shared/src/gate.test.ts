import { describe, expect, test } from "bun:test";
import { type GateInput, gate, gatePassed } from "./gate.ts";

const complete: GateInput = {
  userStory: { persona: "経理担当", job: "請求の承認", change: "画面を行き来せず承認できる" },
  objective: "請求処理の時間を減らす",
  keyResult: "承認までの操作を 7 回から 2 回にする",
  candidateCount: 1,
  evidenceCount: 1,
};

describe("gate", () => {
  test("passes when all four checks hold", () => {
    expect(gate(complete)).toEqual({
      userStory: true,
      alignment: true,
      reuse: true,
      evidence: true,
    });
    expect(gatePassed(gate(complete))).toBe(true);
  });

  test("fails on the user story alone", () => {
    expect(gate({ ...complete, userStory: null })).toEqual({
      userStory: false,
      alignment: true,
      reuse: true,
      evidence: true,
    });
    const partial = { persona: "経理担当", job: " ", change: "変わる" };
    expect(gate({ ...complete, userStory: partial }).userStory).toBe(false);
  });

  test("fails on the alignment alone, whichever of objective or key result is missing", () => {
    for (const missing of [{ objective: null }, { keyResult: null }]) {
      expect(gate({ ...complete, ...missing })).toEqual({
        userStory: true,
        alignment: false,
        reuse: true,
        evidence: true,
      });
    }
  });

  test("fails on reuse alone when there is no candidate", () => {
    expect(gate({ ...complete, candidateCount: 0 })).toEqual({
      userStory: true,
      alignment: true,
      reuse: false,
      evidence: true,
    });
  });

  test("fails on evidence alone when there is none", () => {
    const result = gate({ ...complete, evidenceCount: 0 });
    expect(result).toEqual({ userStory: true, alignment: true, reuse: true, evidence: false });
    expect(gatePassed(result)).toBe(false);
  });
});
