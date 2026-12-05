import type { Signal } from "@/generated/api.ts";
import { defineMessages } from "@/i18n/messages.ts";

type Kind = Signal["kind"];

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
    kindSurvey: "アンケート",
    week: (week: number) => `第${week}週`,
    advanceWeek: "週を進める（デモ）",
    replayEnd: "デモを終える",
    justIn: "いま投入",
    demoInitiative: (i: number) =>
      [
        "ログインの共通化（SSO）",
        "センター長のダッシュボード",
        "監査ログ基盤",
        "権限ロールの共通化",
        "保険会社向け API v2",
        "新人の練習のプロトタイプ",
      ][i] ?? "",
    demoQuote: (kind: Kind, title: string | null, n: number) => {
      if (title === null) {
        return {
          deal: `商談 #${n}: 価格の比較表を送ってほしいと言われた`,
          interview: `インタビュー #${n}: 今の運用には大きな不満はないと話していた`,
          inquiry: `問い合わせ #${n}: 請求書の宛名を変えたい`,
          usage: `利用データ #${n}: ログインの回数は先週と変わらない`,
          competitor: `競合 #${n}: 競合が料金プランを改定した`,
          survey: `アンケート #${n}: 満足度は先月と変わらない`,
        }[kind];
      }
      return {
        deal: `商談 #${n}: 「${title}」がないと導入を決められないと言われた`,
        interview: `インタビュー #${n}: 「${title}」の話になると、毎日の手間を具体的に語ってくれた`,
        inquiry: `問い合わせ #${n}: 「${title}」はいつできるのかと聞かれた`,
        usage: `利用データ #${n}: 「${title}」に関わる操作で、やり直しが増えている`,
        competitor: `競合 #${n}: 競合が「${title}」に近い機能を出した`,
        survey: `アンケート #${n}: 「${title}」を自由記述で挙げる回答が増えている`,
      }[kind];
    },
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
    kindSurvey: "Survey",
    week: (week: number) => `Week ${week}`,
    advanceWeek: "Next week (demo)",
    replayEnd: "End demo",
    justIn: "Just in",
    demoInitiative: (i: number) =>
      [
        "Shared sign-in (SSO)",
        "Center manager dashboard",
        "Audit log platform",
        "Shared permission roles",
        "Insurer API v2",
        "Prototype for new-hire practice",
      ][i] ?? "",
    demoQuote: (kind: Kind, title: string | null, n: number) => {
      if (title === null) {
        return {
          deal: `Deal #${n}: they asked for a price comparison sheet`,
          interview: `Interview #${n}: no major complaints about how they work today`,
          inquiry: `Inquiry #${n}: they want to change the name on the invoice`,
          usage: `Usage #${n}: sign-ins are flat week over week`,
          competitor: `Competitor #${n}: a competitor changed its pricing plans`,
          survey: `Survey #${n}: satisfaction is flat month over month`,
        }[kind];
      }
      return {
        deal: `Deal #${n}: they cannot sign without "${title}"`,
        interview: `Interview #${n}: on "${title}", they described the daily effort in detail`,
        inquiry: `Inquiry #${n}: they asked when "${title}" is coming`,
        usage: `Usage #${n}: redos are rising in the steps around "${title}"`,
        competitor: `Competitor #${n}: a competitor shipped something close to "${title}"`,
        survey: `Survey #${n}: more open-ended answers name "${title}"`,
      }[kind];
    },
  },
});
