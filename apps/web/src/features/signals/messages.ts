import { defineMessages } from "@/i18n/messages.ts";

export const signalsMessages = defineMessages({
  ja: {
    title: "シグナル",
    counts: (voices: number, kinds: number) => `${voices} · 観測の種類 ${kinds}`,
    filter: "観測の種類で絞る",
    all: "すべて",
    voicesHeading: "声",
    initiativesHeading: "提案順位 · RICE",
    rankingNote:
      "順位は提案です。チームが合意した日程は、根拠が増えても上書きしません。声と施策は、すべて作り物の見本データです。",
    loading: "読み込み中…",
    loadFailed: "読み込めませんでした。時間をおいて、もう一度開いてください。",
    empty: "まだありません。",
    leadsTo: "つながる施策",
    noInitiative: "つながる施策はまだありません",
    kindDeal: "商談",
    kindInterview: "インタビュー",
    kindInquiry: "問い合わせ",
    kindUsage: "利用データ",
    kindCompetitor: "競合",
  },
  en: {
    title: "Signals",
    counts: (voices: number, kinds: number) => `${voices} · ${kinds} kinds of observation`,
    filter: "Filter by kind of observation",
    all: "All",
    voicesHeading: "Voices",
    initiativesHeading: "Proposal ranking · RICE",
    rankingNote:
      "The ranking is a proposal. A schedule the team agreed on is not overwritten when more evidence arrives. Every voice and initiative here is made-up demo data.",
    loading: "Loading…",
    loadFailed: "Could not load this. Please try again in a moment.",
    empty: "Nothing yet.",
    leadsTo: "Linked initiative",
    noInitiative: "No linked initiative yet",
    kindDeal: "Deal",
    kindInterview: "Interview",
    kindInquiry: "Inquiry",
    kindUsage: "Usage",
    kindCompetitor: "Competitor",
  },
});
