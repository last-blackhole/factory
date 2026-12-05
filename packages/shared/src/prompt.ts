import {
  approachLabels,
  type CandidateApproach,
  type Conclusion,
  conclusionLabels,
} from "./conclusion.ts";
import type { Candidate, InitiativeDecision, InitiativeDetail } from "./initiative.ts";
import type { Locale } from "./locale.ts";
import { formatScore } from "./rice.ts";
import type { ObserverKind } from "./signal.ts";

export type PromptInput = {
  decision: Omit<InitiativeDecision, "prompt">;
  initiative: InitiativeDetail;
  // The chosen candidate. The compared ones come from `initiative.candidates`.
  candidate: Candidate;
  // The language of the headings and field names. Data is inserted as it is, in both.
  locale: Locale;
};

type Words = {
  kinds: Record<ObserverKind, string>;
  conclusions: Record<Conclusion, string>;
  approaches: Record<CandidateApproach, string>;
  unwritten: string;
  // The title with its approach after it.
  titled: (title: string, approach: string) => string;
  none: string;
  decision: string;
  conclusion: (conclusion: string, approach: string) => string;
  reason: string;
  scheduledOn: string;
  judgedOn: string;
  whose: string;
  whoseField: string;
  job: string;
  change: string;
  evidence: string;
  quote: (text: string, kind: string, source: string, date: string) => string;
  measurement: string;
  event: string;
  threshold: string;
  goals: string;
  impact: string;
  reuses: string;
  countLabels: [string, string, string, string];
  compared: string;
  chosen: string;
  how: string;
  prTitle: (id: string) => string;
  noExtras: string;
};

const words: Record<Locale, Words> = {
  ja: {
    kinds: {
      deal: "商談",
      interview: "インタビュー",
      inquiry: "問い合わせ",
      usage: "利用データ",
      competitor: "競合の動き",
      survey: "アンケート",
    },
    conclusions: conclusionLabels,
    approaches: approachLabels,
    unwritten: "(未記入)",
    titled: (title, approach) => `${title}(${approach})`,
    none: "なし",
    decision: "決定",
    conclusion: (conclusion, approach) => `結論: ${conclusion}(入れ方: ${approach})`,
    reason: "理由",
    scheduledOn: "合意した日程",
    judgedOn: "成果を判定する日",
    whose: "誰の、どの行動を変えるか",
    whoseField: "誰の",
    job: "どの業務",
    change: "どう変わるか",
    evidence: "根拠",
    quote: (text, kind, source, date) => `「${text}」(${kind}、${source}、${date} 取得)`,
    measurement: "測り方",
    event: "行動イベント",
    threshold: "成功の閾値",
    goals: "つながる目標",
    impact: "製品への影響",
    reuses: "再利用する既存のもの",
    countLabels: ["ナビの入口", "概念", "設定", "操作"],
    compared: "比べた案(決めた時点の RICE)",
    chosen: "[選んだ案] ",
    how: "進め方",
    prTitle: (id) =>
      `PR のタイトルの末尾に [${id}] を付ける。複数の PR を出すときも、すべてに付ける`,
    noExtras: "ここに書かれていない機能を足さない",
  },
  en: {
    kinds: {
      deal: "deal",
      interview: "interview",
      inquiry: "inquiry",
      usage: "usage data",
      competitor: "competitor move",
      survey: "survey",
    },
    conclusions: {
      build: "Build",
      reuse: "Reuse what exists",
      merge: "Merge",
      trial: "Try small",
      dont_build: "Don't build",
    },
    approaches: { extend: "extend existing", replace: "replace", add: "add separately" },
    unwritten: "(not written)",
    titled: (title, approach) => `${title} (${approach})`,
    none: "none",
    decision: "Decision",
    conclusion: (conclusion, approach) => `Conclusion: ${conclusion} (approach: ${approach})`,
    reason: "Reason",
    scheduledOn: "Agreed schedule",
    judgedOn: "Day to judge the outcome",
    whose: "Whose behavior changes, and how",
    whoseField: "Whose",
    job: "Which job",
    change: "What changes",
    evidence: "Evidence",
    quote: (text, kind, source, date) => `"${text}" (${kind}, ${source}, fetched ${date})`,
    measurement: "How to measure",
    event: "Behavior event",
    threshold: "Success threshold",
    goals: "Connected goals",
    impact: "Product impact",
    reuses: "Existing things to reuse",
    countLabels: ["Nav entries", "Concepts", "Settings", "Operations"],
    compared: "Compared candidates (RICE when decided)",
    chosen: "[Chosen] ",
    how: "How to proceed",
    prTitle: (id) => `End every PR title with [${id}]. Do this on every PR if you open several`,
    noExtras: "Do not add features that are not written here",
  },
};

// Fills a fixed template with the decision's data (ADR 0038). No LLM writes it. Quotes, reasons
// and names are kept as they were in either language. Gate guarantees the story, objective and
// key result, so the "not written" fallback never shows.
export const buildPrompt = ({ decision, initiative, candidate, locale }: PromptInput): string => {
  const w = words[locale];
  const { userStory, measurement, baseline, evidence, candidates } = initiative;
  const planned = candidate.planned;
  const evidenceLines = evidence.map(
    (signal) =>
      `- ${w.quote(signal.quote, w.kinds[signal.kind], `${signal.source.location} ${signal.source.position}`, signal.source.fetchedAt.slice(0, 10))}`,
  );
  const comparedLines = candidates.map(
    (compared) =>
      `- ${compared.id === candidate.id ? w.chosen : ""}${w.titled(compared.title, w.approaches[compared.approach])}: ${formatScore(compared.score)}`,
  );
  const countPairs = [
    [baseline.navEntries, planned.navEntries],
    [baseline.concepts, planned.concepts],
    [baseline.settings, planned.settings],
    [baseline.operations, planned.operations],
  ] as const;
  const countsLine = countPairs
    .map(([now, after], index) => `${w.countLabels[index]} ${now} → ${after}`)
    .join(locale === "ja" ? "、" : ", ");

  return [
    `# [${decision.id}] ${candidate.title}`,
    "",
    `## ${w.decision}`,
    `- ${w.conclusion(w.conclusions[decision.conclusion], w.approaches[candidate.approach])}`,
    `- ${w.reason}: ${decision.reason}`,
    `- ${w.scheduledOn}: ${decision.scheduledOn ?? w.unwritten}`,
    `- ${w.judgedOn}: ${decision.judgedOn ?? w.unwritten}`,
    "",
    `## ${w.whose}`,
    `- ${w.whoseField}: ${userStory?.persona ?? w.unwritten}`,
    `- ${w.job}: ${userStory?.job ?? w.unwritten}`,
    `- ${w.change}: ${userStory?.change ?? w.unwritten}`,
    "",
    `## ${w.evidence}`,
    ...evidenceLines,
    "",
    `## ${w.measurement}`,
    `- ${w.event}: ${measurement?.event ?? w.unwritten}`,
    `- ${w.threshold}: ${measurement?.threshold ?? w.unwritten}`,
    "",
    `## ${w.goals}`,
    `- Objective: ${initiative.objective ?? w.unwritten}`,
    `- Key Result: ${initiative.keyResult ?? w.unwritten}`,
    "",
    `## ${w.impact}`,
    `- ${w.reuses}: ${candidate.reuses ?? w.none}`,
    `- ${countsLine}`,
    "",
    `## ${w.compared}`,
    ...comparedLines,
    "",
    `## ${w.how}`,
    `- ${w.prTitle(decision.id)}`,
    `- ${w.noExtras}`,
    "",
  ].join("\n");
};
