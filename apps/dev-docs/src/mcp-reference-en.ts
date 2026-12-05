// English for every description in the tool definitions
// (packages/shared/src/mcp-tools.ts), keyed by the Japanese text.
//
// The definitions hold one language, the one the MCP server shows to the
// coding agent. The English reference page looks each description up here.
// Rendering fails when an entry is missing, so a description that changes
// cannot ship with stale English.
export const englishDescriptions: Readonly<Record<string, string>> = {
  // Tools
  "合意した決定の一覧を返す。「作らない」と決めた施策は含まない。":
    'Returns the agreed decisions. Initiatives decided as "do not build" are left out.',
  "決定 1 件を、プロンプトの形で返す。プロンプトには、結論と理由、変える行動、根拠の引用、測り方、任せ方の段階と予算の上限、結果の返し方が入る。測り方は、コードで使えるように値でも返す。":
    "Returns one decision as a prompt. The prompt holds the conclusion and its reason, the behavior to change, quotes of the evidence, how to measure, the autonomy level and budget limit, and how to report the result. How to measure is also returned as values, for use in code.",
  "根拠になった声を探す。実装の途中で、本当にそう言っているかを確かめるために使う。decisionId だけを渡すと、その決定の根拠の声をすべて返す。":
    "Searches the signals behind a decision. Use it during implementation to check what people actually said. Given only decisionId, returns every signal behind that decision.",
  "自分のワークスペースが report_result で返した結果を、新しい順に返す。作業を再開するときや、結果が保存されたかを確かめるときに使う。":
    "Returns the results that your workspace reported with report_result, newest first. Use it when resuming work, or to check that a result was stored.",
  "実装の結果を返す。PR を出したとき、または途中でやめたときに呼ぶ。結果は決定に付けて保存される。":
    "Reports the result of the implementation. Call it after opening a pull request, or after abandoning the work. The result is stored with the decision.",

  // Fields
  "決定の ID。例: LB-42": "The ID of the decision. Example: LB-42",
  "決定の結論。build: 作る、reuse: 既存を活かす、merge: 統合する、trial: 小さく試す、remove: リリース済みのものを消す":
    "The conclusion of the decision. build: build it, reuse: use what exists, merge: merge into something else, trial: try it small, remove: remove something already released",
  "返す文章の言語。ja か en。省くと ja":
    "The language of the text returned. ja or en. Defaults to ja",
  "何についての決定か。施策の題名": "What the decision is about. The title of the initiative",
  "施策の状態。agreed: 合意。合意していない施策の決定は返らない":
    "The status of the initiative. agreed: agreed. Decisions of initiatives that are not agreed are not returned",
  "順位。1 が最も優先。選んだ案の RICE の点数が高い順":
    "The rank. 1 is the highest priority. Ordered by the RICE score of the chosen candidate, highest first",
  "合意した決定。順位の高い順": "The agreed decisions, highest rank first",
  "決定をまとめたプロンプト。Decision room の「コピー」ボタンと同じ中身":
    "The prompt that sums up the decision. The same content as the Copy button in the Decision room",
  "探す言葉。引用にこの言葉を含む声を返す。大文字と小文字は区別しない。省くときは decisionId が必要":
    "The words to search for. Returns the signals whose quote contains them. Case is ignored. When left out, decisionId is required",
  "指定すると、その決定の根拠になった声だけを探す":
    "When set, searches only the signals behind that decision",
  "声の引用。元の文のまま": "A quote of the signal, in its original wording",
  "声の種類。deal: 商談、interview: インタビュー、inquiry: 問い合わせ、usage: 利用データ、competitor: 競合の動き、survey: アンケート":
    "The kind of signal. deal: a sales deal, interview: an interview, inquiry: a support inquiry, usage: usage data, competitor: a competitor's move, survey: a survey",
  "出典。元の場所の URL や ID": "The source. The URL or ID of where it came from",
  "出典の中の位置。例: 3 件目": "The position within the source. Example: the third item",
  取得した日時: "When it was fetched",
  "見つかった声。新しい順に、最大 20 件": "The signals found, newest first, at most 20",
  "completed: PR を出した、abandoned: 途中でやめた":
    "completed: a pull request was opened, abandoned: the work was stopped",
  "出した PR の URL。outcome が completed のとき、1 件以上が必要":
    "The URLs of the pull requests opened. At least one is required when outcome is completed",
  "検証の証拠の URL。CI の実行結果など": "The URLs of the verification evidence, such as a CI run",
  計測した行動イベントや指標の名前: "The name of the behavior event or metric measured",
  計測値: "The measured value",
  計測値の一覧: "The measurements",
  "使った費用(米ドル)": "The cost spent, in US dollars",
  "プロトタイプのスナップショット(スクリーンショットや HTML)の URL":
    "The URLs of snapshots of the prototype (screenshots or HTML)",
  "やめた理由。outcome が abandoned のとき必須で、空にできない。completed のときは付けられない":
    "Why the work was abandoned. Required, and not blank, when outcome is abandoned. Not allowed when outcome is completed",
  "measurement の閾値の言語。ja か en。省くと ja。プロンプトは、決めたときの言語のまま":
    "The language of the threshold in measurement. ja or en. Defaults to ja. The prompt stays in the language it was written in",
  "測り方。プロンプトの「測り方」と同じ値。施策に測り方がないときは null":
    "How to measure. The same values as in the prompt. Null when the initiative has no measurement",
  "計測する行動イベントの名前。翻訳しない。計測を実装するときは、この名前で送る":
    "The name of the behavior event to measure. Not translated. Send the event under this name when implementing the measurement",
  成功の閾値: "The threshold for success",
  "判定する日(YYYY-MM-DD)": "The day to judge the outcome (YYYY-MM-DD)",
  "指定すると、その決定の結果だけを返す": "When set, returns only the results of that decision",
  "返した結果。新しい順に、最大 50 件。ほかのワークスペースの結果は含まない":
    "The results reported, newest first, at most 50. Results of other workspaces are left out",
  "出した PR の URL": "The URLs of the pull requests opened",
  "使った費用(米ドル)。返さなかったときは null":
    "The cost spent, in US dollars. Null when none was reported",
  "やめた理由。outcome が completed のときは null":
    "Why the work was abandoned. Null when outcome is completed",
  受け取った日時: "When the result came in",
};
