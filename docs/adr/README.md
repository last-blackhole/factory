# Architecture Decision Records

設計上の判断と、その理由を残す場所。「なぜそうしたか」を後から(人間もエージェントも)追えるようにする。

## いつ書くか

- 後から変えるとコストが高い判断(基盤、runner、データの置き場所など)
- 複数の選択肢を比べて選んだ判断
- 議論で決まったが、コードやドキュメントだけでは理由がわからない判断

## 書き方

1. [template.md](template.md) をコピーして `NNNN-<kebab-case-title>.md` を作る(番号は連番、4 桁ゼロ埋め)
2. 下の一覧の、合う分野の表に 1 行追加して PR を出す

ステータスは管理しない。**main にマージされている ADR が、合意済みの決定。**
マージされた ADR は書き換えない。判断を変えるときは新しい ADR を書き、背景に「NNNN を置き換える」と書く。
置き換えたときは、下の「置き換えられた ADR」に 1 行足し、一覧の「置き換え」の列にも書く。

## 一覧

分野ごとに、番号の順に並べる。「置き換え」の列は、あとの ADR が置き換えた範囲と、その ADR の番号。範囲の中身は「置き換えられた ADR」にある。

### factory とプロダクト

何を作るか。需要から決定、factory への受け渡し、検証と記録まで。

| # | タイトル | 置き換え |
|---|---|---|
| [0001](0001-slack-as-entry-point.md) | 指示の入口を Slack にする | すべて(0038) |
| [0002](0002-cloudflare-as-platform.md) | factory の基盤を Cloudflare にする | 一部(0038) |
| [0003](0003-switchable-runners.md) | runner(頭脳)を切り替え可能にする | すべて(0038) |
| [0004](0004-playbook-and-principles.md) | 固定ワークフローではなく playbook と principle で動かす | |
| [0005](0005-human-approval-at-pr-boundary.md) | 人間の承認は PR の境界で行う | 一部(0038) |
| [0014](0014-hypothesis-and-persona-format.md) | 仮説とペルソナは Markdown + frontmatter で定義する | |
| [0027](0027-demand-and-software-factory.md) | Demand Factory と Software Factory を「決定」でつなぐ | |
| [0028](0028-ontology-as-data-model.md) | オントロジーを中心のデータモデルにし、D1 に置く | |
| [0029](0029-signal-observers.md) | 観測エージェントは共通の契約に従い、出典つきの根拠だけを書く | |
| [0030](0030-rice-ranking.md) | 提案の順位は RICE で計算し直し、合意した決定は動かさない | 一部(0046) |
| [0031](0031-decision-room.md) | 判断は Web の Decision room で行い、3 つの確認を Gate にする | |
| [0032](0032-product-impact-review.md) | 作る前に、製品への影響をオブジェクトの数で比べる | 一部(0046) |
| [0033](0033-autonomy-levels-and-budget.md) | 任せ方の 3 段階と予算の上限は、決定に載せて渡す | |
| [0034](0034-independent-verification.md) | 検証の合否は CI の Gate で決め、証拠のない結果は未検証として記録する | |
| [0035](0035-trajectory-as-ledger.md) | Trajectory を追記のみの記録にし、Ledger の置き場所にする | |
| [0036](0036-outcomes-okr-linkage.md) | Objective、Key Result、施策をつなぎ、作業の完了と成果を分けて持つ | |
| [0037](0037-model-atlas.md) | Model atlas は、公式資料の出典つきの参照データとして持つ | |
| [0038](0038-bring-your-own-factory.md) | factory は持ち込みにし、受け渡しを MCP の契約にする | 一部(0054) |
| [0054](0054-launch-factory-session-from-decision.md) | 決定の画面から Claude Code の routine を起動し、PR の URL を report_result で受け取る | |
| [0056](0056-agent-telemetry-grafana-cloud.md) | factory の実行(Claude Code の routine)のテレメトリーを、OTel で Grafana Cloud に送る | |

### アプリの構成

Web、API、Developer Docs の技術構成。

| # | タイトル | 置き換え |
|---|---|---|
| [0007](0007-language-runtime-toolchain.md) | 言語、実行環境、ツールチェーン | |
| [0008](0008-frontend-stack.md) | フロントエンドの構成(SPA) | |
| [0009](0009-styling.md) | スタイリング(仮決め) | 一部(0042) |
| [0010](0010-backend-stack.md) | バックエンドの構成 | |
| [0011](0011-authentication.md) | 認証: ひとまずなし、必要なら Cloudflare Access | |
| [0012](0012-feature-flags.md) | feature flag は自作する | |
| [0013](0013-behavior-event-tracking.md) | 行動イベントの計測は自作する(Workers → D1) | |
| [0018](0018-error-monitoring.md) | エラー監視: Sentry(無料枠) | |
| [0019](0019-languages-and-devices.md) | 対応言語とデバイス: 日英、スマホと PC の両方 | |
| [0040](0040-single-worker-web-and-api.md) | Web と API を 1 つの Worker としてデプロイし、設定は apps/web に置く | 一部(0044) |
| [0042](0042-ui-components-shadcn.md) | UI コンポーネントは shadcn/ui を使う | |
| [0044](0044-api-contract-with-zod-openapi.md) | API の契約を @hono/zod-openapi で定義し、Web のクライアントを orval で生成する | |
| [0046](0046-rice-per-candidate.md) | RICE は施策の案ごとに持ち、「作らない」は案にしない | |
| [0048](0048-developer-docs-with-blume.md) | Developer Docs を Blume で作り、別の Worker として配信する | 一部(0051) |
| [0049](0049-handoff-mcp-server.md) | 受け渡しの MCP サーバーを、読み取りの 3 つのツールから作る | |
| [0050](0050-mcp-api-key-per-workspace.md) | MCP の書き込みは、ワークスペースごとの API キーで認証する | |
| [0051](0051-developer-docs-in-japanese-and-english.md) | Developer Docs を日本語と英語で出す | |
| [0052](0052-report-result-storage.md) | `report_result` の結果は、決定に付けて、足すだけで保存する | |
| [0053](0053-sentry-setup.md) | Sentry は Web と Worker の両方に入れ、DSN はビルドのときに渡す | |
| [0055](0055-workers-opentelemetry.md) | Worker のトレースは、Workers に組み込みの OpenTelemetry で取り、Cloudflare の画面で見る | |
| [0057](0057-mcp-tools-for-agent-operability.md) | MCP に、agent が迷わず進めるための読み取りを足す | |
| [0058](0058-slack-notifications-through-worker.md) | Slack への通知を Worker から送り、OpenTelemetry のトレースに残す | |

### 開発の道具とリポジトリ運用

モノレポ、テスト、Lint、Git フック、レビュー、マージ。

| # | タイトル | 置き換え |
|---|---|---|
| [0006](0006-repository-workflow.md) | リポジトリ運用: squash merge のみ、設定は Terraform で管理する | |
| [0015](0015-testing.md) | テスト: Bun test、Playwright、MSW | |
| [0016](0016-lint-and-format.md) | Lint とフォーマット: Oxlint と Oxfmt | |
| [0017](0017-monorepo-ci-deploy.md) | モノレポ構成、CI、デプロイ | 一部(0023) |
| [0020](0020-dependency-updates.md) | 依存関係の更新: Renovate と Dependabot | |
| [0021](0021-git-hooks.md) | Git フック: Lefthook | |
| [0022](0022-ai-code-review.md) | AI による自動レビュー: Gemini Code Assist | |
| [0023](0023-nx-monorepo.md) | モノレポのタスク実行は Nx にする | |
| [0024](0024-typecheck-with-tsrs.md) | 型チェックは tsrs を使う | |
| [0025](0025-secret-scanning.md) | 秘密情報の検出: Betterleaks | 一部(0026) |
| [0026](0026-secret-scan-diff-only.md) | 秘密情報のスキャンは差分だけにする | |
| [0047](0047-auto-merge-on-approval.md) | 承認 1 件と CI の成功で、PR を自動でマージする | |
| [0053](0053-pr-lifecycle-in-the-cloud.md) | PR の作成から本番への反映までを、手元のマシンを使わずに通す | |

### デプロイとインフラ

Cloudflare へのデプロイと Terraform。

| # | タイトル | 置き換え |
|---|---|---|
| [0039](0039-cf-cli-on-node.md) | Cloudflare の操作は cf CLI で行い、cf だけ Node.js で動かす | |
| [0041](0041-deploy-on-merge.md) | main へのマージで、本番にマイグレーションとデプロイを自動で行う | 一部(0047) |
| [0043](0043-terraform-state-in-r2.md) | Terraform の state を R2 に置き、認証情報は実行のたびに渡す | 一部(0045) |
| [0045](0045-terraform-cloudflare-in-actions.md) | infra/cloudflare の plan と apply を GitHub Actions で行う | 一部(0047) |

## 置き換えられた ADR

| # | 置き換えた ADR | 範囲 |
|---|---|---|
| 0001 | 0038 | すべて |
| 0002 | 0038 | factory の部品。Cloudflare を基盤にすることは残る |
| 0003 | 0038 | すべて |
| 0005 | 0038 | Slack のボタンでの承認と、サンドボックスの通信先を絞る前提。PR の境界での承認は残る |
| 0009 | 0042 | UI コンポーネントライブラリ。Tailwind CSS を使うことは残る |
| 0017 | 0023 | Turborepo。Bun workspaces、CI(GitHub Actions)、デプロイ先(Workers)は残る |
| 0025 | 0026 | スキャンする範囲(履歴の全体)。Betterleaks を使うことと、バイナリの検証は残る |
| 0030 | 0046 | RICE の値を持つ単位(施策ごとから、案ごとへ)。式と、合意した決定を動かさないことは残る |
| 0032 | 0046 | 計画後の差分を持つ単位と、「作らない」の扱い。指標の 4 つと、入れ方と結論の対応は残る |
| 0038 | 0054 | 棄却要件「Decision room のボタンから、そのまま factory を動かす」と、Last Blackhole から coding agent を呼ぶとクラウドの実行環境が要るという理由。持ち込みであること、受け渡しの中身、MCP の契約は残る |
| 0040 | 0044 | Web が API を呼ぶ方法(hc の型付きクライアント)。1 つの Worker にすることは残る |
| 0041 | 0047 | 人間がマージのボタンを押す前提。承認が、マージ、デプロイ、マイグレーションの承認を兼ねる。デプロイの順番と中身は残る |
| 0043 | 0045 | 棄却要件「CI からの plan と apply」。`infra/cloudflare` は CI で apply する。state の置き場所と手元での実行は残る |
| 0045 | 0047 | plan への承認を、マージではなく PR の承認で行う。plan と apply を Actions で行うことは残る |
| 0048 | 0051 | 言語(日本語だけ)。Blume を使うこと、置き場所、配信の形は残る |
