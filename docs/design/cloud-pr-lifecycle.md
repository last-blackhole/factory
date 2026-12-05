# PR をクラウドで通す構成

- 状態: 案(未合意)
- 対象: 決定の画面から factory を起動し、PR を出して、本番に反映するまで

関連する ADR は次の 2 つ。

- [0053](../adr/0053-pr-lifecycle-in-the-cloud.md): PR の作成から本番への反映までを、手元のマシンを使わずに通す
- [0054](../adr/0054-launch-factory-session-from-decision.md): 決定の画面から Claude Code の routine を起動し、PR の URL を report_result で受け取る

## この文書の位置づけ

- 構成を変える判断は ADR に書く。この文書は、2 つの ADR の決定を図にまとめたものである
- 人がするのは、決定の画面でボタンを押すことと、PR を承認することの 2 つだけになる

## 全体の流れ

ボタンを押してから、本番に反映し、プレビューを片付けるまで。

```mermaid
sequenceDiagram
  autonumber
  actor H as 人
  participant LB as Last Blackhole<br/>(Worker + D1)
  participant R as Claude Code routine<br/>(Anthropic のクラウド)
  participant GH as GitHub
  participant CI as GitHub Actions
  participant CF as Cloudflare<br/>(プレビュー / 本番)

  H->>LB: 「factory を起動」(合意した決定)
  LB->>LB: 実行中の実行がないか確かめる
  LB->>R: routine の fire(text = LB-42)
  R-->>LB: セッションの ID と URL
  LB-->>H: セッションの URL を表示(実行中)
  R->>LB: MCP get_decision(LB-42)
  LB-->>R: 決定のプロンプト
  R->>R: AGENTS.md に従って実装
  R->>GH: ブランチを push、REST で PR を作る([LB-42])
  R->>LB: MCP report_result(PR の URL)
  LB-->>H: PR の URL を表示(完了)

  GH->>CI: pull_request
  par Gate
    CI->>CI: ci.yml(合否はここだけ)
  and 英訳
    CI->>GH: docs-sync が英訳をコミット
  and プレビューと検証
    CI->>CF: Worker Preview と PR 専用 D1
    CI->>CF: verify(別セッション): 模擬ユーザー、before / after
    CI->>GH: 検証の証拠を PR にコメント
  end

  H->>GH: PR を見て承認
  GH->>CI: auto-merge → deploy
  CI->>CF: 本番の D1 にマイグレーション → Worker をデプロイ
  CI-->>H: Slack に通知
  GH->>CI: PR を閉じた
  CI->>CF: プレビューと PR 専用 D1 を消す
```

- 合否は `ci.yml` の Gate だけが決める。verify の結果は証拠で、合否には入れない(ADR 0034)
- 英訳のコミットは push のたびに走り、承認の前に済む。承認のあとに push すると承認が無効になるため(ADR 0047)
- verify の画像は `assets/e2e-screenshots` ブランチに置き、PR のブランチには push しない

## 実行の状態

決定の画面から見た、1 回の起動の状態。

```mermaid
stateDiagram-v2
  state "起動中" as firing
  state "実行中" as running
  state "PR を出した / 途中でやめた" as done
  state "応答なし" as silent

  [*] --> firing: 「factory を起動」
  firing --> running: fire が成功(セッションの URL を記録)
  firing --> [*]: fire が失敗(記録せず、エラーを表示)
  running --> done: 起動のあとに report_result が来た(最新の結果)
  running --> silent: 6 時間たっても来ない
  done --> [*]
  silent --> [*]

  note right of running
    この決定では起動できない
    (fire に冪等キーがないため)
  end note
```

- routine には、完了の通知も、出力を読む API もない。PR の URL は、セッションに `report_result` で返してもらう
- 応答なしのときは、セッションの URL から人が様子を見る。PR のタイトルの決定の ID(`[LB-42]`)からも、決定にたどれる

## 部品のつながり

```mermaid
flowchart LR
  human(["人"])

  subgraph LB["Last Blackhole(Cloudflare)"]
    ui["決定の画面<br/>起動ボタン、実行、PR の URL"]
    runs["POST /api/initiatives/:id/runs"]
    mcp["/api/mcp<br/>get_decision、report_result"]
    db[("D1<br/>決定、実行、結果")]
    secret{{"secrets<br/>routine の ID とトークン"}}
  end

  subgraph AN["Anthropic のクラウド"]
    routine["Claude Code routine<br/>setup script: mise、bun install<br/>.mcp.json、AGENTS.md"]
  end

  subgraph GHB["GitHub"]
    pr["PR"]
    ci["ci.yml<br/>合否はここだけ"]
    sync["docs-sync<br/>英訳をコミット"]
    preview["preview.yml<br/>PR 専用 D1"]
    verify["verify<br/>claude-code-action + Playwright"]
    deploy["auto-merge → deploy"]
    cleanup["PR を閉じたら片付け"]
  end

  subgraph CF["Cloudflare"]
    pv["Worker Preview<br/>c0mpiled-kfc-pr-n"]
    prod["本番の Worker と D1"]
  end

  human -->|押す| ui --> runs
  secret -.-> runs
  runs -->|fire| routine
  runs --- db
  routine -->|get_decision、report_result| mcp --- db
  routine -->|push、REST で作る| pr
  pr --> ci & sync & preview
  preview --> pv
  preview --> verify -->|証拠| pr
  verify -.->|操作| pv
  human -->|承認| pr
  pr --> deploy --> prod
  pr --> cleanup -.->|消す| pv
```

| 部品 | 置き場所 | ADR |
|---|---|---|
| 起動ボタン、実行の記録 | `apps/web`、`apps/api`、`packages/db` | 0054 |
| routine の ID とトークン | Worker の secrets(登録は人が行う) | 0054 |
| routine のプロンプト | claude.ai/code/routines | 0054 |
| クラウドの環境 | Claude Code の環境の設定(setup script、環境変数、ネットワーク) | 0053、0054 |
| MCP の接続先 | リポジトリの `.mcp.json` | 0054 |
| PR ごとの D1 | `preview.yml` と、PR を閉じたときのワークフロー | 0053 |
| 英訳 | `docs-sync` のワークフロー | 0053 |
| 独立した検証 | preview のあとのジョブ | 0053 |

## まだ確かめていないこと

最初の PR で確かめる。

- クラウドセッションが、リポジトリの `.mcp.json` の MCP サーバーを使えるか
- `gh api` の REST で PR を作れるか(GraphQL を使う `gh pr create` は拒否される)
- mise が、クラウドの環境のネットワークの制限の中で、Bun や Terraform を取ってこられるか
- CI で模擬ユーザーを動かせるか(Issue #7)
