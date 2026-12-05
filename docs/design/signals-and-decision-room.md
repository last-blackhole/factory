# Design doc: シグナル画面と Decision room の仮実装

- 状態: 案(未合意)
- 書いた人: taiki

関連する文書は次の 2 つ。

- 構成: [system-architecture.md](system-architecture.md)
- テーブルの定義: [physical-design.md](physical-design.md)

## 1. 目的

ピッチの 0:29〜1:15 を、実際に動く画面で通せるようにする。

1. 届いた声が、施策につながって見える(シグナル画面)
2. 施策の案を RICE と UI の変化で比べ、選んで合意する(Decision room)
3. 合意した決定をプロンプトにして、手元の coding agent に渡す(「コピー」ボタン)

これは Issue #25 のクリティカルパスの 4 番目にあたる。

### outcome と測り方

taiki が決めた。Issue #3(成功指標)が決まったら見直す。

- **変えたい行動**: 判断する人が、根拠と案の比較を見てから決め、その決定をそのまま factory に渡す
- **測り方**: 次の 2 つを、デモの環境で通せること
  - シグナル画面を開いてから、プロンプトをコピーするまでを、画面の中だけで終えられる
  - コピーしたプロンプトを貼った coding agent が、タイトルの末尾に `[LB-n]` が付いた PR を出す
- 実ユーザーの行動イベントでは測らない。行動イベントの計測(ADR 0013)がまだないからである

### やらないこと

- 観測エージェントによる取り込み。声は見本データで代える
- 声、根拠のリンク、施策、案を、画面や API から足すこと、直すこと
- 新しい根拠が届いたときの、点数の計算し直しの記録(ADR 0030 の「前後の点数を記録する」)
- 合意したあとで、条件が崩れた施策を再レビューに戻すこと
- オントロジー、Objective と Key Result のテーブル、MCP、Trajectory、任せ方の段階と予算

## 2. 用語

| 言葉 | 意味 | コードでの名前 |
|---|---|---|
| シグナル(声) | 元の発言やデータの引用と、その出典(ADR 0029) | `Signal` |
| 根拠 | シグナルを施策に結びつけるリンク(ADR 0029 の Evidence) | `Evidence` |
| 施策 | 解きたい困りごとと、その解き方の候補のまとまり | `Initiative` |
| 案 | 施策の解き方の 1 つ。入れ方、RICE の値、計画後の数を持つ(ADR 0046) | `Candidate` |
| 入れ方 | 既存を広げる、置き換える、別に足す、作らない(ADR 0032) | `Approach` |
| 決定 | 施策についての結論と理由。足すだけで、書き換えない(ADR 0031) | `Decision` |
| Gate | 合意の前に確かめる 3 つの確認と、根拠の有無(ADR 0031) | `Gate` |

## 3. ドメインモデル

`packages/shared` に Zod のスキーマとして置く。下は、そこから出る型の形である。

```ts
type ObserverKind = "deal" | "interview" | "inquiry" | "usage" | "competitor" | "survey";

interface Signal {
  id: string;
  kind: ObserverKind;
  quote: string; // 元の文のまま
  source: {
    location: string; // 元の場所(URL または ID)
    position: string; // その中の位置
    fetchedAt: string; // 取得した日時(ISO 8601)
  };
  initiativeIds: string[]; // 根拠としてつながっている施策。0 件でもよい
}

type InitiativeStatus = "proposed" | "in_review" | "agreed" | "re_review";

// 案が持てる入れ方。「作らない」は案にしない(下の「不変条件」)
type CandidateApproach = "extend" | "replace" | "add";

interface Rice {
  reach: number; // 四半期あたりに届く人数。0 以上の整数
  impact: 0.25 | 0.5 | 1 | 2 | 3;
  confidence: number; // 0 より大きく 1 以下
  effort: number; // 人週。0 より大きい
}

// ユーザーが覚えるものの数(ADR 0032)
interface ImpactCounts {
  navEntries: number;
  concepts: number;
  settings: number;
  operations: number;
}

interface Candidate {
  id: string;
  approach: CandidateApproach;
  title: string;
  summary: string;
  rice: Rice;
  score: number; // API が計算して返す
  planned: ImpactCounts; // 計画後の数
  reuses: string | null; // 再利用する既存のもの
}

interface Gate {
  userStory: boolean;
  alignment: boolean;
  reuse: boolean;
  evidence: boolean;
}

interface InitiativeSummary {
  id: string;
  title: string;
  problem: string;
  status: InitiativeStatus;
  score: number | null; // いちばん点数の高い案の点数。案がなければ null
  evidenceCount: number;
  gate: Gate;
  decisionId: string | null; // いまの決定(例: "LB-3")
}

interface InitiativeDetail extends InitiativeSummary {
  userStory: { persona: string; job: string; change: string } | null;
  objective: string | null;
  keyResult: string | null;
  measurement: { event: string; threshold: string } | null;
  baseline: ImpactCounts; // いまの数
  candidates: Candidate[]; // 点数の高い順
  evidence: Signal[];
  decision: Decision | null; // いまの決定
}

type Conclusion = "build" | "reuse" | "merge" | "trial" | "dont_build";

interface Decision {
  id: string; // "LB-" + 番号
  initiativeId: string;
  conclusion: Conclusion;
  candidateId: string | null;
  reason: string;
  scheduledOn: string | null; // 合意した日程(YYYY-MM-DD)
  judgedOn: string | null; // 成果を判定する日(YYYY-MM-DD)
  decidedBy: string;
  decidedAt: string;
  prompt: string | null;
}

// 画面から送る形
type Locale = "ja" | "en";

// locale は、プロンプトを書く言語。画面で選んでいる言語を送る
type NewDecision = { reason: string; decidedBy: string; locale: Locale } & (
  | { choice: "dont_build" }
  | { choice: "adopt" | "trial"; candidateId: string; scheduledOn: string; judgedOn: string }
);
```

### 不変条件

- **シグナルには出典がある。** `source` の 3 つは必須である。欠けたものはスキーマが拒否する(ADR 0029)
- **根拠はシグナルと施策の両方を指す。** 片方しかないリンクは保存できない
- **「作らない」は案ではない。** 案は、何かを変える解き方だけにする。「作らない」は、合意の前の確認がそろえば、どの施策でも選べる結論である。確認がそろわないうちは、「作らない」も決められない(API は 409 を返す)。効果が 0 の案に RICE を付けても、比べる意味がないからである
- **結論は、送られた `choice` から API が決める。** 画面は結論そのものを送らない

| `choice` | 案の入れ方 | 決定の結論 |
|---|---|---|
| `dont_build` | なし | 作らない |
| `adopt` | 既存を広げる(`extend`) | 既存を活かす(`reuse`) |
| `adopt` | 置き換える(`replace`) | 統合する(`merge`) |
| `adopt` | 別に足す(`add`) | 作る(`build`) |
| `trial` | どれでも | 小さく試す(`trial`) |

- この形にすると、「作らないのに案がある」「小さく試すのに案がない」という決定を、送ることができない。ADR 0031 の「小さく試すを選べるのは、入れ方が作らない以外のとき」は、型で守られる
- **決定は足すだけ。** 同じ施策に新しい決定を足すと、前の決定を置き換える。施策の「いまの決定」は、番号がいちばん大きい決定である。前の決定を指す値は持たない。番号の順が、置き換えの履歴になる

## 4. 計算と判定

すべて `packages/shared` の純粋な関数にする。D1 にも時刻にも触れない。

### RICE(ADR 0030、0046)

```ts
riceScore(rice: Rice): number // reach × impact × confidence ÷ effort
```

- 案ごとに計算する。施策の点数は、いちばん点数の高い案の点数である
- 点数は保存しない。読むたびに、同じ値から計算する
- 表示は小数第 1 位までに丸める。並べ替えは、丸める前の値で行う

### 順位

`GET /api/initiatives` は、次の順で返す。

1. まだ合意していない施策(`proposed`、`in_review`、`re_review`)。点数の高い順。案のない施策は最後
2. 合意した施策(`agreed`)。いまの決定の番号が大きい順(新しく決めた順)

合意した施策は、点数で並べ替えない(ADR 0030)。

### Gate(ADR 0031)

```ts
gate(input: {
  userStory: InitiativeDetail["userStory"];
  objective: string | null;
  keyResult: string | null;
  candidateCount: number;
  evidenceCount: number;
}): Gate
```

| 確認 | 仮実装で「そろった」と見なす条件 | ADR 0031 との違い |
|---|---|---|
| ユーザーストーリー | 誰の、どの業務が、どう変わるかの 3 つが書かれている | オントロジーのオブジェクトを指していない。文章である |
| 全体との整合 | Objective と Key Result の両方が書かれている | テーブルではなく、施策に文章で持つ |
| 既存オブジェクトの再利用 | 案が 1 つ以上ある(いまの数と計画後の数を比べられる) | 数は、オントロジーから数えたものではなく、入力された値である |
| 根拠 | 根拠が 1 件以上つながっている | 同じ |

- 4 つがすべてそろわない施策は、API が合意にしない。「作らない」の決定でも同じである
- 条件を文章で代えているだけで、Gate の基準そのものは変えていない

### プロンプト(ADR 0038)

```ts
buildPrompt(input: {
  decision: Omit<Decision, "prompt">;
  initiative: InitiativeDetail;
  candidate: Candidate; // 選んだ案。比べた案は initiative.candidates から取る
  locale: Locale;
}): string
```

決まったテンプレートに、決定のデータを埋めて作る。LLM に書かせない。根拠の引用は、元の文のまま入れる。

```text
# [LB-3] 請求詳細から承認まで完了できるようにする

## 決定
- 結論: 既存を活かす(入れ方: 既存を広げる)
- 理由: <決定の理由>
- 合意した日程: 2026-12-19
- 成果を判定する日: 2027-01-16

## 誰の、どの行動を変えるか
- 誰の: <persona>
- どの業務: <job>
- どう変わるか: <change>

## 根拠
- 「<引用>」(問い合わせ、<元の場所> <位置>、2026-12-01 取得)
- ...

## 測り方
- 行動イベント: <event>
- 成功の閾値: <threshold>

## つながる目標
- Objective: <objective>
- Key Result: <keyResult>

## 製品への影響
- 再利用する既存のもの: <reuses>
- ナビの入口 5 → 5、概念 12 → 12、設定 9 → 9、操作 7 → 2

## 比べた案(決めた時点の RICE)
- [選んだ案] 請求詳細から承認まで完了できるようにする(既存を広げる): 96.0
- 承認機能を新しく作る(別に足す): 32.0
- 承認履歴の画面を請求詳細に統合する(置き換える): 20.0

## 進め方
- PR のタイトルの末尾に [LB-3] を付ける。複数の PR を出すときも、すべてに付ける
- ここに書かれていない機能を足さない
```

- ADR 0038 が挙げる項目のうち、任せ方の段階と予算、`report_result` の呼び方は入れない。どちらもまだないからである
- テンプレートは日本語と英語の 2 つを持つ。見出しと項目名が変わる。施策、案、引用の文章は、選んだ言語の側を入れる。決定の理由は、入力された文のまま入れる。下の例は日本語のものである
- 比べた案のスコアをプロンプトに書く。スコアは保存しない値なので、決めた時点のスコアが残る場所は、このプロンプトだけである
- 作ったプロンプトは、決定と一緒に保存する。あとから施策や案のデータが変わっても、渡した文面は変わらない

## 5. API

`apps/api/src/routes.ts` に足す。足したあとで `bun run generate:api` を実行し、生成物をコミットする(ADR 0044)。

| メソッドとパス | `operationId` | 返すもの |
|---|---|---|
| `GET /api/signals` | `listSignals` | `{ signals: Signal[] }`。取得した日時の新しい順 |
| `GET /api/initiatives` | `listInitiatives` | `{ initiatives: InitiativeSummary[] }`。上の「順位」の順 |
| `GET /api/initiatives/{id}` | `getInitiative` | `{ initiative: InitiativeDetail }` |
| `POST /api/initiatives/{id}/decisions` | `createInitiativeDecision` | `{ decision: Decision }` |
| `POST /api/demo/reset` | `resetDemo` | `{ deletedDecisions: number }` |

`POST` の応答は次のとおり。

| 状態 | `error` | いつ |
|---|---|---|
| 201 | なし | 決定を足し、施策を「合意」にした |
| 400 | `invalid_decision` | 入力がスキーマに合わない。`candidateId` がこの施策の案ではない |
| 400 | `measurement_required` | 「作らない」以外の決定なのに、施策に測り方がない(principle 2)。Gate の基準には足さず、入力の条件として扱う |
| 404 | `initiative_not_found` | 施策がない |
| 409 | `gate_not_passed` | Gate がそろっていない。応答に `gate` を含める |
| 409 | `decision_conflict` | 決定の番号が、同時に足された決定と重なった |

- 既存の `GET /api/decisions` と `POST /api/decisions` は変えない
- 読み取りの 3 つ(`GET`)は、クエリの `locale`(`ja` か `en`。省くと `ja`)を受け取り、その言語の文章を返す。点数、順番、Gate は、言語によって変わらない
- 決定を足すときは、本文の `locale` の言語で、施策と案の文章を読んでプロンプトを作る
- 型の名前は、実装では `InitiativeDecision`、`NewInitiativeDecision` である。`Decision` と `NewDecision` は、いまの記録の API が使っている。この文書では、短く `Decision`、`NewDecision` と書く
- `score` は、丸める前の値を返す。小数第 1 位に丸めるのは、`packages/shared` の `formatScore` で、画面が使う
- 400(案が違う、測り方がない)は、Gate の 409 より先に判定する

### デモのやり直し(`POST /api/demo/reset`)

デモやリハーサルを、最初の状態からやり直すための API である。taiki が決めた。

- `initiative_decisions` の行を、見本データの決定(`claim-status-lookup` の最初の決定)を除いて消す。決定を持っていた施策の状態を、`in_review`(レビュー中)に戻す。見本データの決定を持つ施策は「合意」のままにする。2 つを 1 つの `batch` にまとめる
- 声、根拠、施策、案は消さない。既存の `decisions`(記録の画面)にも触れない
- 消した番号は、あとの決定に使わない(マイグレーション 0005)
- 「決定は足すだけで、書き換えない」(ADR 0031)の例外である。本物の決定を入れるようになったら、この API を消す。認証がないので、URL を知っている人は誰でも呼べる。消えるのは、作り物のデータに対する決定だけである
- 状態は、見本データを入れたときの値には戻らない。「提案」のまま決めた施策も、「レビュー中」になる
- 声、根拠、施策、案を書く API は作らない

## 6. 画面

### ルート

ルーティングは TanStack Router を入れる(ADR 0008)。ルートはコードで定義する。

| パス | 画面 |
|---|---|
| `/` | `/signals` へ移す |
| `/signals` | シグナル画面。`?initiative=<id>` で、施策を選んだ状態になる |
| `/decision-room` | 施策の一覧(RICE 順) |
| `/decision-room/$initiativeId` | Decision room |
| `/ledger` | いまの「決定と根拠」の画面。中身は変えない |

上部に、シグナル、Decision room、記録の 3 つのナビを置く。右端に、言語の切り替え(日本語 / EN)と、「デモのデータを消す」を置く。

### 言語の切り替え

LP と同じく、日本語と英語を切り替えられるようにする(ADR 0019)。taiki が決めた。

- 切り替わるのは、画面の文言(見出し、ボタン、項目名、状態や結論などの表示名、エラーの文)、日付の書き方、見本データの文章(声の引用、施策や案の名前と説明、ユーザーストーリー、Objective と Key Result、測り方)、これから作るプロンプトの言語である
- 切り替わらないのは、人が入力したものと、すでに渡したものである。決定の理由、決めた人、保存済みのプロンプトは、入れた言語のまま出す
- 見本データの文章は、DB に日本語と英語の両方を持つ([physical-design.md](physical-design.md))。読み取りの API は `locale` を受け取り、その言語の文章を返す。応答の型は、言語によらず同じである。画面は、言語を切り替えると読み込み直す
- 選んだ言語は、ブラウザに保存する(`localStorage`)。保存がなければ、ブラウザの言語にかかわらず英語にする。`<html lang>` も合わせる
- 言語は、クライアントの状態として Jotai の atom に持つ(ADR 0008)。URL には入れない
- ライブラリは入れない。文言は、機能のフォルダの `messages.ts` に、`{ ja: {...}, en: {...} }` の形で置く。英語の側の型を日本語の側から作り、片方にしかないキーを型エラーにする
- 画面のコードに、文言を直接書かない。`useMessages(messages)` が、いまの言語の側を返す
- いまの「記録」の画面(`/ledger`)は、日本語のままにする

### デモのデータを消す

- ナビの右端のボタンを押すと、確認を出す。「決定をすべて消して、最初の状態に戻します。」
- 確認すると `POST /api/demo/reset` を呼び、施策と決定の読み込みをやり直す
- 失敗したら、「消せませんでした。もう一度試してください。」と出す

### シグナル画面

```text
┌ シグナル ──────────────────────────┬ 提案(RICE 順) ─────────────────┐
│ [問い合わせ] 2026-12-01            │ 1  請求の承認          96.0     │
│ 「請求を承認するボタンはどこ…」    │    根拠 3 件  レビュー中         │
│ Slack #support › スレッド 3 件目   │    Decision room で見る →        │
│ → 請求の承認                       │ 2  CSV 出力の文字化け  24.0     │
├────────────────────────────────────┤    根拠 2 件  提案               │
│ [商談] 2026-11-28                  │ ─ 合意済み ─                     │
│ 「承認機能がないと決裁が…」        │ (まだありません)                 │
│ Notion 商談メモ › 3 段落目         │                                  │
│ → 請求の承認                       │                                  │
└────────────────────────────────────┴──────────────────────────────────┘
```

- 左は声の一覧。観測の種類、引用、出典、つながっている施策の名前を出す。観測の種類は 5 つにする(taiki が決めた。LP は 6 つと書いているが、6 つめは読み取れない。ADR 0029)
- 右は施策の一覧。点数、根拠の件数、状態を出す
- 施策を選ぶと、その施策につながる声だけを強調する。声を選ぶと、つながる施策を強調する。線は引かない
- スマホの幅では、左右を上下に並べる(ADR 0019)

### Decision room

```text
請求の承認                                    [レビュー中]
請求を 1 件承認するのに、画面を行き来して 7 回操作している

┌ 根拠(3 件) ──────────────────────────────────────────────────────┐
│ 「…」 問い合わせ  Slack #support › …                              │
└────────────────────────────────────────────────────────────────────┘
┌ 案の比較 ──────────────────────────────────────────────────────────┐
│              いま   A 既存を広げる   B 別に足す   C 置き換える      │
│ RICE          -        96.0            32.0          20.0          │
│ ナビの入口    5         5               6             4            │
│ 概念         12        12              14            12            │
│ 設定          9         9              12             9            │
│ 操作          7         2               4             3            │
│ R / I / C / E          120/2/0.8/2    120/2/0.8/6   120/1/0.5/3    │
└────────────────────────────────────────────────────────────────────┘
┌ 3 つの確認 ────────────────────────────────────────────────────────┐
│ ✓ ユーザーストーリー  ✓ 全体との整合  ✓ 既存の再利用  ✓ 根拠       │
└────────────────────────────────────────────────────────────────────┘
┌ 決める ────────────────────────────────────────────────────────────┐
│ ( ) A を採用する → 既存を活かす   ( ) B → 作る   ( ) C → 統合する   │
│ ( ) 作らない          [ ] 小さく試す                               │
│ 理由 [                                  ]  決めた人 [        ]     │
│ 合意した日程 [    ]  成果を判定する日 [    ]         [合意する]     │
└────────────────────────────────────────────────────────────────────┘
┌ 決定 LB-3 ─────────────────────────────────────────────────────────┐
│ <プロンプト>                                          [コピー]      │
└────────────────────────────────────────────────────────────────────┘
```

- 案の比較は、いちばん点数の高い案を左に置き、見出しに印を付ける。「いま」より数が減る欄と増える欄は、文字で区別する(色だけに頼らない)
- 案を選ぶと、対応する結論を選択肢の横に出す。「小さく試す」は、案を選んでいるときだけ選べる
- Gate がそろっていないときは、足りない確認を名前で示し、「合意する」を押せなくする。押せても、API が 409 を返す
- 合意すると、決定とプロンプトを出す。「コピー」を押すと、クリップボードに入れて「コピーしました」と出す
- 「作らない」の決定には、プロンプトと「コピー」を出さない。理由だけを出す
- すでに決定がある施策を開いたときは、いまの決定を先に出す。決め直すと、新しい決定が前の決定を置き換える

### 読み込み中、失敗、空のとき

いまの画面(`App.tsx`)と同じ言い回しにそろえる。

| とき | 表示 |
|---|---|
| 読み込み中 | 「読み込み中…」 |
| 読み込めない | 「読み込めませんでした。時間をおいて、もう一度開いてください。」(`role="alert"`) |
| 声や施策が 0 件 | 「まだありません。」 |
| 施策が見つからない(404) | 「この施策は見つかりません。」と、一覧へのリンク |
| 合意に失敗 | 「合意できませんでした。もう一度試してください。」。409 の `gate_not_passed` のときは、足りない確認の名前 |

### 見た目

LP の `site.css` の値を、`apps/web/src/index.css` のトークンに入れる。画面のコードは、いままでどおりトークンだけを使う(`.oxlintrc.json` のルール)。

| LP の値 | 入れるトークン |
|---|---|
| `--paper` `#F6F5F0` | `--background` |
| `--chip` `#FFFFFF` | `--card`、`--popover` |
| `--ink` 黒の 85 % | `--foreground` |
| `--ink-2` 黒の 60 % | `--muted-foreground` |
| `--stroke-2` 黒の 12 % | `--border`、`--input` |
| `--void` `#0B0B0A` と `--on-void` `#F4F4EE` | `--primary`、`--primary-foreground` |
| `--accent` `#4A7BF2` | `--ring` と、新しく足す `--brand` |

- 見出しは Instrument Serif、本文は Instrument Sans、数字と ID は DM Mono にする。`@fontsource` のパッケージを、バージョンを固定して足す。日本語は OS のフォントに任せる
- LP は明るい配色だけなので、暗い配色は用意しない
- 足す shadcn/ui の部品は、`badge`、`card`、`input`、`textarea`、`label`、`radio-group`、`checkbox`、`alert-dialog` である。足した部品に対応する要素を、`react/forbid-elements` にも足す

## 7. コードの構成

パッケージは増やさない。`apps/web`、`apps/api`、`packages/shared`、`packages/db` の 4 つのままにする。

### FE: 機能ごとに分け、使う場所の近くに置く

```text
apps/web/src/
  main.tsx                ルーターと QueryClient を組み立てる
  router.tsx              ルートの定義
  AppShell.tsx            ナビと枠。言語の切り替えと、デモのデータを消すボタン
  i18n/                   言語の atom、useMessages、枠の文言
  features/
    signals/              シグナル画面
      SignalsPage.tsx
      SignalsPage.test.tsx
      SignalList.tsx
      messages.ts         この機能の文言と表示名(日本語と英語)
    decision-room/        施策の一覧、Decision room
      InitiativeListPage.tsx
      DecisionRoomPage.tsx
      DecisionRoomPage.test.tsx
      CandidateComparison.tsx
      GateChecklist.tsx
      DecideForm.tsx
      PromptCard.tsx
      messages.ts         この機能の文言と表示名(日本語と英語)
    ledger/               いまの App.tsx、DecisionForm.tsx、decisions.ts を移す
  components/ui/          shadcn/ui の部品
  generated/api.ts        orval が生成するクライアント
  lib/、fetcher.ts        いまのまま
```

- 画面、その画面だけが使う部品、テスト、文言と表示名の定義を、機能のフォルダにまとめる
- 機能のフォルダは、ほかの機能のフォルダを読まない。2 つの機能で使うものができたら、そのときに `components/` へ出す。先回りして共通化しない
  - 施策の一覧は、シグナル画面と Decision room の両方で出す。これは最初から `components/InitiativeList.tsx` に置く
- サーバーの状態は、生成したクライアント(TanStack Query)だけが持つ。機能の中に、API の結果の写しを持たない
- ファイル名は目安である。実装で分け方が変わってもよいが、上の 2 つの決まりは守る

### BE: 機能ごとに分け、依存の向きだけを守る

```text
apps/api/src/
  index.ts                Worker の入口
  app.ts                  ルートを束ねる。OpenAPI の文書を出す
  routes.ts               API の契約(ルートとスキーマ)。いまのまま 1 ファイル
  signals/
    handlers.ts           ルートの実装
    queries.ts            D1 の読み取りと、行から型への変換
  initiatives/
    handlers.ts           ルートの実装
    queries.ts            D1 の読み書きと、行から型への変換
    decide.ts             ユースケース「決定を足す」
  ledger/
    handlers.ts           いまの /decisions の実装を移す
  demo/
    handlers.ts           デモのやり直し
  test-support.ts

packages/shared/src/
  signal.ts               Signal のスキーマ
  initiative.ts           Initiative、Candidate、Decision のスキーマ
  rice.ts                 riceScore
  gate.ts                 gate
  conclusion.ts           choice と入れ方から結論を決める
  prompt.ts               buildPrompt(日本語と英語のテンプレート)
  decision.ts             いまの仮の決定のスキーマ。変えない
```

層の役割は、onion architecture と同じ向きにそろえる。下の一覧で、上にある層は、下にある層を読まない。

| 層 | 置き場所 | 決まり |
|---|---|---|
| ドメイン | `packages/shared` | 純粋な関数とスキーマだけ。D1、HTTP、時刻、乱数に触れない |
| ユースケース | `apps/api/src/*/decide.ts` | 読む、ドメインの関数で判定する、書く、の順番を持つ。Hono の `Context` を受け取らない。結果は判別できる型で返す |
| インフラ | `apps/api/src/*/queries.ts` | Drizzle での読み書き。DB の行の形を、この外に出さない |
| プレゼンテーション | `routes.ts`、`*/handlers.ts` | 入力の検証と、ユースケースの結果から HTTP の状態への対応 |

ユースケースの形は次のとおり。時刻は引数で受け取る。テストで固定できるようにするためである。

```ts
type DecideResult =
  | { ok: true; decision: Decision }
  | { ok: false; error: "initiative_not_found" }
  | { ok: false; error: "invalid_candidate" }
  | { ok: false; error: "measurement_required" }
  | { ok: false; error: "gate_not_passed"; gate: Gate }
  | { ok: false; error: "decision_conflict" };

decide(db: Database, initiativeId: string, input: NewDecision, now: Date): Promise<DecideResult>
```

ハンドラーは、`invalid_candidate` を 400 の `invalid_decision` として返す。ほかの `error` は、5 章の表の名前のまま返す。

入れないものと、その理由は次のとおり。

- **リポジトリのインターフェースと DI**: 差し替える相手がいない。テストは、メモリ上の SQLite に本物のマイグレーションを当てて動かす。DB を D1 から替える予定もない(ADR 0010)
- **層ごとのフォルダ(`domain/`、`usecase/`、`infra/`)**: ルートは 4 つである。層で先に分けると、1 つの変更で 4 つのフォルダを行き来する
- **読み取りのユースケース**: ハンドラーが `queries.ts` を呼び、ドメインの関数で点数と Gate を付けて返す。間に 1 行だけの関数を挟まない

次のどちらかが起きたら、インターフェースを入れる。

- HTTP 以外の入口(MCP、観測エージェント)が、同じ処理を呼ぶようになった。`decide` が `Context` を受け取らないのは、このときにそのまま呼べるようにするためである
- 外部のサービス(LLM、Slack、Notion)を呼ぶ処理が入り、テストで差し替えが要るようになった

## 8. ADR との違い

| ADR | ADR の決定 | 仮実装 | 扱い |
|---|---|---|---|
| 0030 | RICE の 4 つの値を、施策ごとに持つ | 案ごとに持つ | ADR 0046 で決定を変える |
| 0032 | 入れ方は 4 つ。差分は施策が持つ | 案が入れ方と計画後の数を持つ。「作らない」は案にしない | ADR 0046 で決定を変える |
| 0028 | オントロジーを中心のモデルにする | 作らない。文章と数で代える | 仮実装の省略。ADR は変えない |
| 0029 | 根拠は、施策またはオブジェクトに結びつく | 施策だけに結びつく | 同上 |
| 0031 | 状態は、提案、レビュー中、合意、再レビューと進む | 実装する遷移は「合意にする」だけ。ほかの状態は見本データが持つ | 同上 |
| 0036 | Objective と Key Result を関係でつなぐ | 施策に文章で持つ | 同上 |
| 0038 | プロンプトに段階、予算、結果の返し方を入れる | 入れない | 同上 |
| 0040 | ADR 0031 を実装するときに、`decisions` のテーブルと画面を置き換える | テーブルと画面を残し、`/ledger` に移す | 置き換えは、Trajectory(ADR 0035)を作るときに行う |

## 9. テスト

差分の行のカバレッジは 80 % 以上が要る。いまのテストと同じ作りにする。

| 対象 | 確かめること |
|---|---|
| `packages/shared` | `riceScore` の値。`gate` の 4 つの確認が、それぞれ単独で落ちること。`choice` と入れ方から結論が決まること。`buildPrompt` が、引用を元の文のまま入れ、ID を入れること。英語のテンプレートでも、同じデータが入ること |
| `apps/api` | 一覧の順番(未合意は点数順、合意済みは動かない)。Gate がそろわないと 409 になり、決定が増えないこと。合意すると施策が「合意」になり、プロンプトが保存されること。決め直すと、新しい決定がいまの決定になり、前の決定の行が残ること。施策の状態と決定の有無が、ずれないこと。ほかの施策の案を送ると 400 になること。`locale` を変えると文章が変わり、点数、順番、Gate は変わらないこと。デモのやり直しで、決定が 0 件になり、決定を持っていた施策が「レビュー中」に戻り、消した番号が再び使われないこと。見本データの決定は残ること |
| `apps/web` | 画面から API の本物のルートを呼ぶ(メモリ上の D1)。声と施策が出ること。Gate がそろわないと合意できないこと。合意するとプロンプトが出て、コピーできること。言語を切り替えると、文言と見本データの文章が変わり、点数と順番は変わらないこと。デモのデータを消すと、合意した施策が「レビュー中」に戻ること |

- テスト用の D1 には、見本データを入れない。テストは、自分で必要な行を作る。見本データを変えても、テストが落ちないようにするためである([physical-design.md](physical-design.md) の「マイグレーション」)
- 画面は、開発サーバーで実際に操作して確かめる。スマホの幅でも見る

## 10. PR の分け方

| 順 | ブランチ | 中身 | 前提 |
|---|---|---|---|
| 0 | `docs/signals-decision-room-design` | この 3 つの文書と ADR 0046 | なし |
| 1 | `feat/signals-and-decisions-api` | 共有のスキーマと関数、テーブル、見本データ、API(デモのやり直しを含む)、生成したクライアント | 0 の合意 |
| 2 | `feat/signals-screen` | ルーティング、ナビ、言語の切り替え、デモのデータを消すボタン、見た目のトークン、シグナル画面、施策の一覧 | 1 |
| 3 | `feat/decision-room` | Decision room と「コピー」 | 2 |

- 1 は、テーブルの追加と行の追加だけなので、画面より先に本番へ出してよい
- 2 と 3 は、ルートの定義(`router.tsx`)だけを共有する。2 が枠を作り、3 がルートを 1 つ足す

## 11. ローカルでの検証

PR を出すと、`preview.yml` が、全 PR で共有するプレビュー用の D1 にマイグレーションを当てる。当てたあとは、マイグレーションのファイルを直せない。そのため、マイグレーションを含む PR は、ローカルで下の手順を済ませてから push する。

### 準備

```bash
mise install
bun install
```

### 1. 自動のチェック

リポジトリの直下で実行する。どれも成功すること。

```bash
bun run typecheck
bun run lint
bun run format:check
bun run test
bun run coverage:diff
```

- `test` には、マイグレーションと見本データを検査するテストが入っている([physical-design.md](physical-design.md) の 6 章と 7 章)
- `coverage:diff` は、main との差分の行のカバレッジが 80 % 以上で成功する

### 2. ローカルの D1 を作り直して、起動する

```bash
cd apps/web
bun run db:reset:local
bun run dev
```

- `db:reset:local` は、ローカルの D1 を消して、マイグレーションを最初から当て直す。新しい worktree では、先に `mise trust` が要ることがある。マイグレーションのファイルを直したあとは、必ずこれを実行する(`migrate:local` は、当て済みのファイルを当て直さない)
- マイグレーションが 1 つでも失敗したら、そこで直す。push のあとでは直せない

### 3. API を確かめる(PR 1)

別の端末で実行する。

```bash
curl -s http://localhost:5173/api/signals | jq '.signals | length'
curl -s http://localhost:5173/api/initiatives | jq '.initiatives[] | {id, status, score, gate}'
curl -s http://localhost:5173/api/initiatives/instant-ai-answer | jq '.initiative.candidates[] | {title, score}'
curl -s 'http://localhost:5173/api/initiatives/instant-ai-answer?locale=en' | jq '.initiative.title'
```

| 確かめること | 期待する結果 |
|---|---|
| 声の件数 | 8 |
| 施策の順番 | `instant-ai-answer`(480)が先頭。案のない `call-notes-automation` は未合意の最後で、`score` は `null`。合意済みの `claim-status-lookup`(`LB-1`)がそのあと |
| `instant-ai-answer` の案の点数 | 480、144、120 の順 |
| `locale=en` を付けた施策の名前 | 英語の名前。点数は同じ |
| Gate がそろわない施策(`transfer-handoff-memo`)に決定を送る | 409 `gate_not_passed`。決定は増えない |
| `instant-ai-answer` に、いちばん点数の高い案で決定を送る | 201。ID は `LB-2`、結論は `reuse`、プロンプトに引用 3 件と `[LB-2]` が入る |
| もう一度、同じ施策に決定を送る | 201。ID は `LB-3`。`LB-2` の行は残る |
| `POST /api/demo/reset` | 200。`deletedDecisions` は 2。施策の状態は `in_review`。`claim-status-lookup` は `LB-1` のまま「合意」。次の決定は `LB-4` |

決定を送る例は次のとおり。`<案の ID>` は、3 つめの `curl` の結果から取る。

```bash
curl -s -X POST http://localhost:5173/api/initiatives/instant-ai-answer/decisions \
  -H 'content-type: application/json' \
  -d '{"choice":"adopt","candidateId":"<案の ID>","scheduledOn":"2026-12-19","judgedOn":"2027-01-16","reason":"操作が 7 回から 2 回に減る","decidedBy":"taiki","locale":"ja"}'
```

### 4. 画面を確かめる(PR 2、PR 3)

`http://localhost:5173` を開いて、次の順に操作する。PC の幅と、スマホの幅(375px)の両方で見る。

1. シグナル画面に、声が 6 件、施策が RICE の順に出る
2. 「その場で AI の答え」を選ぶと、つながる声 3 件が強調される
3. Decision room を開く。案の比較に、3 つの案と「いま」の数が並ぶ
4. 「転送の引き継ぎメモ」では、足りない確認が名前で示され、合意できない
5. 「その場で AI の答え」で案を選び、理由と日付を入れて合意する。プロンプトが出る
6. 「コピー」を押し、エディタに貼って、画面のプロンプトと同じ文面であることを見る
7. 言語を EN に切り替える。文言も、声の引用や施策の名前も英語になる。点数と順番は変わらない。再読み込みしても EN のままである。EN のまま合意すると、プロンプトが英語で出る
8. 「デモのデータを消す」を押す。「その場で AI の答え」が「レビュー中」に戻り、もう一度 5 を通せる

### 5. push の前に

- マイグレーションのファイルを、これ以上直さないことを確かめる。直したら、2 からやり直す
- push のあとでテーブルや見本データを直すときは、新しいマイグレーションを足す

## 12. 決まっていないこと

人が決める。

| こと | 案 |
|---|---|
| 決めた人の入力 | 自由に入力する。ログインがないので、確かめようがない(ADR 0011、0031) |
