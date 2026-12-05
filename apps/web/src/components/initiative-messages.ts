import { defineMessages } from "@/i18n/messages.ts";

// Texts for the initiative list, which both the Signals screen and the Decision room show.
export const initiativeMessages = defineMessages({
  ja: {
    loading: "読み込み中…",
    loadFailed: "読み込めませんでした。時間をおいて、もう一度開いてください。",
    empty: "まだありません。",
    agreedHeading: "合意済み",
    noneAgreed: "まだありません",
    evidence: (count: number) => `根拠 ${count} 件`,
    noScore: "案なし",
    openDecisionRoom: "Decision room で見る →",
    linked: "つながっている",
    statusProposed: "提案",
    statusInReview: "レビュー中",
    statusAgreed: "合意",
    statusReReview: "再レビュー",
  },
  en: {
    loading: "Loading…",
    loadFailed: "Could not load this. Please try again in a moment.",
    empty: "Nothing yet.",
    agreedHeading: "Agreed",
    noneAgreed: "None yet",
    evidence: (count: number) => `${count} piece${count === 1 ? "" : "s"} of evidence`,
    noScore: "No options",
    openDecisionRoom: "See in Decision room →",
    linked: "Linked",
    statusProposed: "Proposed",
    statusInReview: "In review",
    statusAgreed: "Agreed",
    statusReReview: "Re-review",
  },
});
