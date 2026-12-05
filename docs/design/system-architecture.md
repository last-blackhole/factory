# システムアーキテクチャ

- 状態: 案(未合意)
- 対象: シグナル画面と Decision room の仮実装を入れた時点の Last Blackhole

関連する文書は次の 2 つ。

- 機能の設計: [signals-and-decision-room.md](signals-and-decision-room.md)
- テーブルの定義: [physical-design.md](physical-design.md)

## この文書の位置づけ

- 目指す全体像は ADR 0027 にある。この文書は、そのうち**今回までに実際に動く範囲**を書く
- [factory-architecture.md](../factory-architecture.md) は、factory をホストする前提の古い構成である。ADR 0038 が置き換えた
- 構成を変える判断は ADR に書く。この文書は、ADR の決定を 1 枚にまとめたものである

## 全体図

```mermaid
flowchart TB
  person["判断する人<br/>(PdM、創業者、FDE)"]

  subgraph browser["ブラウザ"]
    spa["Web(React の SPA)<br/>シグナル画面、Decision room、記録"]
  end

  subgraph worker["Worker: c0mpiled-kfc(1 つだけ、ADR 0040)"]
    assets["静的アセット<br/>apps/web のビルド結果"]
    api["API(Hono、/api/*)<br/>RICE の計算、Gate、プロンプトの生成"]
  end

  d1[("D1<br/>signals、evidence、initiatives、<br/>initiative_candidates、initiative_decisions、<br/>decisions(仮のテーブル)")]

  subgraph byo["持ち込みの factory(ADR 0038)"]
    agent["手元の coding agent"]
  end

  github["GitHub<br/>PR(タイトルの末尾に [LB-n])"]

  person -->|"見る、決める"| spa
  spa -->|"画面の取得"| assets
  spa <-->|"JSON(生成したクライアント、ADR 0044)"| api
  api <--> d1
  person -->|"プロンプトをコピーして貼る"| agent
  agent -->|"ブランチ、PR"| github
  person -->|"レビュー、マージ"| github
```

- Last Blackhole がホストするのは、Worker と D1 だけである
- Demand Factory から Software Factory へ渡るものは、プロンプト 1 つである。今回は人がコピーして運ぶ
- coding agent と GitHub は、Last Blackhole の API を呼ばない。結果を受け取る経路(`report_result`)は、今回は作らない

## 構成要素

| 要素 | 置き場所 | 役割 | 今回の変更 |
|---|---|---|---|
| Web | `apps/web` | 画面。デプロイの単位で、Worker の設定を持つ | ルーティングを入れる。画面を 2 つ足す |
| API | `apps/api` | `/api/*`。入力の検証、計算、Gate、D1 の読み書き | ルートを 5 つ足す |
| 共有コード | `packages/shared` | Web と API で共有する型、検証(Zod)、純粋な関数 | シグナル、施策、案、決定のスキーマ。RICE、Gate、プロンプトの関数 |
| DB の定義 | `packages/db` | Drizzle のテーブルの定義と、マイグレーション | テーブルを 5 つ足す。見本データを入れる |
| D1 | Cloudflare | 永続化。本番、プレビュー、ローカルの 3 つ | テーブルが増える |

### コードの依存の向き

```mermaid
flowchart LR
  web["apps/web"] --> shared["packages/shared"]
  web -.->|"openapi.json から生成した<br/>クライアントと型"| api["apps/api"]
  api --> shared
  api --> db["packages/db"]
```

- `packages/shared` は、ほかのパッケージに依存しない。D1 にも HTTP にも触れない
- Web は `packages/db` を読まない。DB の形は API の中に閉じる
- API の契約は `apps/api/src/routes.ts` が持つ。Web のクライアントは、そこから生成する(ADR 0044)

## 責任の置き場所

ひとつの値には、ひとつの持ち主を置く。

| こと | 持ち主 | ほかの場所での扱い |
|---|---|---|
| RICE の点数、施策の順位 | API(計算は `packages/shared` の関数) | Web は、返ってきた値と順番をそのまま表示する。計算し直さない |
| Gate の判定(3 つの確認と根拠の有無) | API(判定は `packages/shared` の関数) | Web は結果を表示する。合意のボタンを無効にするのは表示のためで、止めるのは API である |
| 入れ方と結論の対応(ADR 0032) | `packages/shared` | API が決定に書き込む。Web は選択肢の表示に使う |
| プロンプトの文面 | API(テンプレートは `packages/shared` の関数) | 決定と一緒に D1 に保存する。Web は保存された文面をコピーするだけ |
| 決定の ID(`LB-n`) | D1(`initiative_decisions.number`) | API が `LB-` を付けて返す |
| 画面で選んでいる施策 | URL | ブラウザの状態として別に持たない |

LLM は、今回の範囲のどこでも呼ばない。点数、判定、プロンプトは、すべてコードで作る(ADR 0030、0036、0038)。

## 主な流れ

### 根拠を見て、決めて、渡す

```mermaid
sequenceDiagram
  actor P as 判断する人
  participant W as Web
  participant A as API
  participant D as D1
  participant C as coding agent

  P->>W: シグナル画面を開く
  W->>A: GET /api/signals、GET /api/initiatives
  A->>D: 読み取り
  A-->>W: 声の一覧、RICE 順の施策
  P->>W: 施策を選ぶ
  W->>A: GET /api/initiatives/{id}
  A-->>W: 根拠、案ごとの RICE と数の比較、Gate の状態
  P->>W: 案と結論を選び、理由を書いて合意する
  W->>A: POST /api/initiatives/{id}/decisions
  A->>D: 施策、案、根拠の件数を読む
  A->>A: Gate を判定する
  alt Gate がそろっていない
    A-->>W: 409(そろっていない確認の一覧)
  else そろっている
    A->>A: プロンプトを作る
    A->>D: 決定を足し、施策を「合意」にする(1 つの batch)
    A-->>W: 201(決定とプロンプト)
    P->>W: 「コピー」を押す
    P->>C: プロンプトを貼る
    C-->>P: タイトルの末尾に [LB-n] が付いた PR
  end
```

- 決定の追加と、施策の状態の更新は、D1 の `batch` で 1 回にまとめる。片方だけが書かれた状態を作らない
- 「作らない」の決定には、プロンプトを作らない。factory に渡すものがないからである(ADR 0031)

## 環境とデプロイ

| 環境 | Worker | D1 | 反映のきっかけ |
|---|---|---|---|
| ローカル | `bun run dev`(`http://localhost:5173`) | ローカルの D1。`bun run migrate:local` で作る | 手元 |
| プレビュー | PR ごとの Worker Preview | `c0mpiled-kfc-preview`(全 PR で共有) | PR を出す、更新する(`preview.yml`) |
| 本番 | `c0mpiled-kfc` | `c0mpiled-kfc` | main へのマージ(`deploy.yml`、ADR 0041) |

- 本番への反映の順番は、typecheck と test、D1 のマイグレーション、Worker のデプロイである
- 今回のマイグレーションは、テーブルの追加と行の追加だけである。デプロイ済みのコードは、そのまま動き続ける
- 見本データは、マイグレーションとして入れる。3 つの環境に、同じ手順で同じデータが入る。エージェントが手元から本番の D1 に書くことはしない
- プレビューの D1 は共有なので、ある PR で足した決定は、ほかの PR のプレビューにも見える

## 全体像(ADR 0027)のうち、今回作る範囲

| 部品 | 今回 | 補足 |
|---|---|---|
| Web の画面: シグナル、Decision room | 作る | 仮実装 |
| API: RICE の計算、3 つの確認、プロンプトの生成 | 作る | |
| D1: 根拠、施策、案、決定 | 作る | 薄い形。オントロジーは参照しない |
| 受け渡し: 「コピー」ボタン | 作る | ADR 0038 が決めた、最初の 1 つ |
| 観測エージェント(Cron Triggers、Workflows、AI Gateway) | 作らない | 根拠は見本データで代える(Issue #25) |
| オントロジー(`objects`、`relations`) | 作らない | ユーザーストーリーと再利用の対象は、文章で持つ |
| Objective と Key Result のテーブル | 作らない | 施策に文章で持つ |
| MCP サーバー | 作らない | ADR 0038 の順番どおり、「コピー」のあとで作る |
| Trajectory、Outcomes、Model atlas の画面 | 作らない | |
| 任せ方の段階と予算(ADR 0033) | 作らない | プロンプトには入れない |
| 認証 | 作らない | ADR 0011 のとおり |

## 制約と、受け入れること

- **認証がない。** URL を知っている人は、誰でも決定を足せる。そのため、入れるのは作り物の見本データだけにする。実在の顧客の発言を入れない
- **Workers Free の上限。** CPU 時間は 1 リクエスト 10 ミリ秒までである(Issue #25)。今回の処理は、数十行の読み取りと四則演算だけで、LLM も外部への通信もない。上限に当たる見込みは小さいが、デプロイのあとで実測する
- **決定は足すだけ。** 決定を更新する API も、1 件ずつ消す API も作らない。決定を変えるときは、新しい決定を足して前の決定を置き換える(ADR 0031)。例外は、デモをやり直すための `POST /api/demo/reset` である。決定をすべて消す。本物の決定を入れるようになったら、この API を消す
- **同時に 2 人が決めると、片方が失敗する。** 決定の番号が重なったら、あとの人に 409 を返す。画面は「もう一度試してください」と出す。複数人での同時編集は、ADR 0031 が棄却している
