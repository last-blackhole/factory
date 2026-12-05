import { describe, expect, test } from "bun:test";
import { concludeDecision } from "./conclusion.ts";

describe("concludeDecision", () => {
  test("adopting maps the approach to a conclusion", () => {
    expect(concludeDecision({ choice: "adopt", approach: "extend" })).toBe("reuse");
    expect(concludeDecision({ choice: "adopt", approach: "replace" })).toBe("merge");
    expect(concludeDecision({ choice: "adopt", approach: "add" })).toBe("build");
  });

  test("a trial is a trial whatever the approach", () => {
    for (const approach of ["extend", "replace", "add"] as const) {
      expect(concludeDecision({ choice: "trial", approach })).toBe("trial");
    }
  });

  test("not building needs no approach", () => {
    expect(concludeDecision({ choice: "dont_build" })).toBe("dont_build");
  });
});
