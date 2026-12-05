import { describe, expect, test } from "bun:test";
import { formatScore, riceScore } from "./rice.ts";

describe("riceScore", () => {
  test("is reach x impact x confidence / effort", () => {
    expect(riceScore({ reach: 120, impact: 2, confidence: 0.8, effort: 2 })).toBeCloseTo(96);
    expect(riceScore({ reach: 120, impact: 2, confidence: 0.8, effort: 6 })).toBeCloseTo(32);
    expect(riceScore({ reach: 120, impact: 1, confidence: 0.5, effort: 3 })).toBeCloseTo(20);
  });

  test("is 0 when nobody is reached", () => {
    expect(riceScore({ reach: 0, impact: 3, confidence: 1, effort: 1 })).toBe(0);
  });
});

describe("formatScore", () => {
  test("shows one decimal place", () => {
    expect(formatScore(96)).toBe("96.0");
    expect(formatScore(32.04)).toBe("32.0");
    expect(formatScore(7.25)).toBe("7.3");
  });
});
