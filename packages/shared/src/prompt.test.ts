import { describe, expect, test } from "bun:test";
import type { Candidate, InitiativeDetail } from "./initiative.ts";
import { buildPrompt } from "./prompt.ts";
import { riceScore } from "./rice.ts";

const candidate = (
  id: string,
  title: string,
  approach: Candidate["approach"],
  effort: number,
  operations: number,
): Candidate => {
  const rice = { reach: 120, impact: 2, confidence: 0.8, effort } as const;
  return {
    id,
    approach,
    title,
    summary: title,
    rice,
    score: riceScore(rice),
    planned: { navEntries: 5, concepts: 12, settings: 9, operations },
    reuses: approach === "extend" ? "請求詳細の画面" : null,
  };
};

const chosen = candidate("c1", "請求詳細から承認まで完了できるようにする", "extend", 2, 2);
const quote = "請求を承認するボタンが見つからない。\n詳細と権限の画面を行き来している";

const initiative: InitiativeDetail = {
  id: "invoice-approval",
  title: "請求の承認",
  problem: "請求を 1 件承認するのに、7 回操作している",
  status: "in_review",
  score: chosen.score,
  evidenceCount: 1,
  gate: { userStory: true, alignment: true, reuse: true, evidence: true },
  decisionId: null,
  userStory: { persona: "経理担当", job: "請求の承認", change: "画面を行き来せず承認できる" },
  objective: "請求処理の時間を減らす",
  keyResult: "承認までの操作を 7 回から 2 回にする",
  measurement: { event: "invoice_approved", threshold: "操作回数の中央値が 3 回以下" },
  baseline: { navEntries: 5, concepts: 12, settings: 9, operations: 7 },
  candidates: [chosen, candidate("c2", "承認機能を新しく作る", "add", 6, 4)],
  evidence: [
    {
      id: "s1",
      kind: "inquiry",
      quote,
      source: {
        location: "slack:#support",
        position: "スレッド 3 件目",
        fetchedAt: "2026-12-01T03:00:00.000Z",
      },
      initiativeIds: ["invoice-approval"],
    },
  ],
  decision: null,
  runs: [],
};

const decision = {
  id: "LB-3",
  initiativeId: "invoice-approval",
  conclusion: "reuse",
  candidateId: "c1",
  reason: "いちばん点数が高く、既存の画面で足りる",
  scheduledOn: "2026-12-19",
  judgedOn: "2027-01-16",
  decidedBy: "taiki",
  decidedAt: "2026-12-04T00:00:00.000Z",
} as const;

describe("buildPrompt", () => {
  const prompt = buildPrompt({ decision, initiative, candidate: chosen, locale: "ja" });

  test("puts the decision id in the heading and in the PR rule", () => {
    expect(prompt.startsWith("# [LB-3] 請求詳細から承認まで完了できるようにする\n")).toBe(true);
    expect(prompt).toContain("PR のタイトルの末尾に [LB-3] を付ける");
  });

  test("keeps the quote as it was, with its source", () => {
    expect(prompt).toContain(
      `- 「${quote}」(問い合わせ、slack:#support スレッド 3 件目、2026-12-01 取得)`,
    );
  });

  test("states the conclusion, the dates and the reason", () => {
    expect(prompt).toContain("- 結論: 既存を活かす(入れ方: 既存を拡張する)");
    expect(prompt).toContain("- 合意した日程: 2026-12-19");
    expect(prompt).toContain("- 成果を判定する日: 2027-01-16");
    expect(prompt).toContain("- 理由: いちばん点数が高く、既存の画面で足りる");
  });

  test("compares every candidate and marks the chosen one, with the score at decision time", () => {
    expect(prompt).toContain(
      "- [選んだ案] 請求詳細から承認まで完了できるようにする(既存を拡張する): 96.0",
    );
    expect(prompt).toContain("- 承認機能を新しく作る(新しく追加する): 32.0");
  });

  test("shows the counts before and after", () => {
    expect(prompt).toContain("ナビの入口 5 → 5、概念 12 → 12、設定 9 → 9、操作 7 → 2");
    expect(prompt).toContain("- 再利用する既存のもの: 請求詳細の画面");
  });

  test("carries the story, the measurement and the goals", () => {
    expect(prompt).toContain("- 誰の: 経理担当");
    expect(prompt).toContain("- 行動イベント: invoice_approved");
    expect(prompt).toContain("- Objective: 請求処理の時間を減らす");
    expect(prompt).toContain("- Key Result: 承認までの操作を 7 回から 2 回にする");
  });

  test("marks what is missing instead of failing", () => {
    const bare = buildPrompt({
      decision,
      initiative: {
        ...initiative,
        userStory: null,
        measurement: null,
        objective: null,
        keyResult: null,
      },
      candidate: { ...chosen, reuses: null },
      locale: "ja",
    });
    expect(bare).toContain("- 誰の: (未記入)");
    expect(bare).toContain("- 行動イベント: (未記入)");
    expect(bare).toContain("- 再利用する既存のもの: なし");
  });
});

describe("buildPrompt in English", () => {
  const prompt = buildPrompt({ decision, initiative, candidate: chosen, locale: "en" });

  test("changes the headings and field names, not the data", () => {
    expect(prompt).toContain("## Decision");
    expect(prompt).toContain("- Conclusion: Reuse what exists (approach: extend existing)");
    expect(prompt).toContain("## Compared candidates (RICE when decided)");
    expect(prompt).not.toContain("## 決定");
    expect(prompt).toContain("- Reason: いちばん点数が高く、既存の画面で足りる");
    expect(prompt).toContain(
      `"${quote}" (inquiry, slack:#support スレッド 3 件目, fetched 2026-12-01)`,
    );
    expect(prompt).toContain("- Whose: 経理担当");
    expect(prompt).toContain("- Behavior event: invoice_approved");
  });

  test("carries the same data: id, dates, scores and counts", () => {
    expect(prompt.startsWith("# [LB-3] 請求詳細から承認まで完了できるようにする\n")).toBe(true);
    expect(prompt).toContain("- Agreed schedule: 2026-12-19");
    expect(prompt).toContain("- Day to judge the outcome: 2027-01-16");
    expect(prompt).toContain(
      "- [Chosen] 請求詳細から承認まで完了できるようにする (extend existing): 96.0",
    );
    expect(prompt).toContain("- 承認機能を新しく作る (add separately): 32.0");
    expect(prompt).toContain(
      "Nav entries 5 → 5, Concepts 12 → 12, Settings 9 → 9, Operations 7 → 2",
    );
    expect(prompt).toContain("- Existing things to reuse: 請求詳細の画面");
  });

  test("tells the agent to end every PR title with the decision id", () => {
    expect(prompt).toContain("End every PR title with [LB-3]");
  });
});
