# AGENTS.md

このリポジトリで作業するすべてのエージェント(Claude Code / Codex / Claude Managed Agents)と人間のための共通ルール。
`CLAUDE.md` はこのファイルを読み込むだけにして、ルールはここに一本化する。

## このリポジトリについて

c0mpiled-15: SanFransokyo #3(2026-12-05)向けのハッカソンプロジェクト。
作るのは **Outcome Factory**: 機能を作る factory ではなく、outcome を出す factory。

- 思想: [docs/factory-vision.md](docs/factory-vision.md)
- 技術構成: [docs/factory-architecture.md](docs/factory-architecture.md)
- 規範: [principles/outcome.md](principles/outcome.md)

## ディレクトリ

| パス | 中身 |
|---|---|
| `docs/` | 設計ドキュメント(日本語) |
| `docs/adr/` | 設計判断の記録(ADR)。書き方は [docs/adr/README.md](docs/adr/README.md) |
| `docs/design/` | 機能ごとの設計(構成、design doc、物理設計) |
| `principles/` | オーケストレーターが従う規範 |
| `infra/github/` | GitHub リポジトリ設定の Terraform |
| `infra/cloudflare/` | Cloudflare のリソース(D1)の Terraform |
| `apps/` | アプリケーション。`apps/web` は React の SPA で、デプロイの単位(Worker の設定を持つ)。`apps/api` は Hono の API(D1)。1 つの Worker として配信する(ADR 0040) |
| `apps/dev-docs/` | Developer Docs(Blume)。ページは `content/` の MDX。アプリとは別の Worker として配信する(ADR 0048) |
| `packages/` | 共有コード。`packages/shared` は Web と API で共有する型と検証、`packages/db` は D1 の表の定義とマイグレーション |

## Outcome principles(要約)

詳細は [principles/outcome.md](principles/outcome.md)。

1. 作る前に、outcome ツリー(ビジネス指標 → 行動変化)のどこにつながるかを書く。線が引けないなら作らない
2. 機能ごとに、どの行動がどう変わるはずかと、その測り方を先に決める。測れないものは作らない
3. 最小の介入から試す。「ついでに便利そう」な機能は足さない
4. 期待した行動が出なければ、直す前にまず消すことを検討する
5. 判断(作った / 作らなかった / 消した)とその理由を Ledger に残す
6. outcome そのものを決めたり変えたりするのは人間。エージェントは提案までにとどめる

## 作業の進め方

- **main に直接 push しない。** 必ずブランチを切って PR を出す(main のルールセット `protect-main` が、直接の push を拒否する)
- マージは **squash merge のみ**。squash 後のコミットメッセージは PR タイトルになる
- **承認(approve)が 1 件付き、CI が通ると、PR は自動でマージされる**(`auto-merge.yml`、ADR 0047)
  - 承認は、マージと本番へのデプロイの承認になる。マージを待ちたいときは、承認せずにコメントで伝える
  - 承認のあとに push したら、もう一度承認をもらう。承認されたコミットだけがマージされる
  - 承認できるのは、リポジトリに書き込める人間だけ。エージェントは PR を承認しない
  - チェックが落ちた、コンフリクトした、ワークフローのファイルを変えていてマージを拒否された、のどれかで Auto merge が失敗したら、直してもう一度承認するか、人間が手でマージする
- **手でマージするときは、CI が通るまでマージしない。** Free プランでは必須チェックを強制できないので、ルールとして守る。CI が終わる前にマージしてブランチを消すと、PR の CI が検査できないまま終わる
- PR タイトルとコミットメッセージは Conventional Commits 形式: `feat:` / `fix:` / `docs:` / `chore:` / `refactor:` / `test:`
- PR タイトルは、Conventional Commits の接頭辞(`feat:` や `fix(web):` など)だけを英語にし、そのあとの説明は日本語で書く(例: `feat: 候補ごとに RICE を表示する`)
- ブランチ名は `<type>/<短い説明>`(例: `feat/slack-controller`、`docs/factory-vision`)
- ブランチの中では自由に作業してよい。外に出る操作(PR の承認とマージ、デプロイ、外部サービスへの書き込み)は人間の承認を待つ
- 1 PR は 1 つの目的に絞る

## セットアップとコマンド

ツールのバージョンは `mise.toml` で固定している。実行環境とパッケージ管理は Bun(ADR 0007)。

```bash
mise install         # Bun、Node.js、Betterleaks、Terraform を入れる
bun install          # 依存を入れ、Git フックを設定する
bun run typecheck    # 型チェック(tsrs、ADR 0024)
bun run lint         # Lint(Oxlint、ADR 0016)。警告もエラーとして扱う
bun run format       # フォーマット(Oxfmt、ADR 0016)。Markdown は対象外
bun run format:check # フォーマットの確認だけ
bun run coverage:diff # main との差分の行のテストカバレッジ(80 % 以上で成功)
bun run fallow:audit --base origin/main # 差分が持ち込む未使用コード、重複、複雑さ(Fallow)
```

### 開発とデプロイ(`apps/web`)

Cloudflare の操作は cf CLI で行う(ADR 0039)。cf は Bun の上で動かないので、スクリプトからは `./cf-node.sh` を経由して Node.js で動かす。

```bash
cd apps/web
bun run migrate:local  # ローカルの D1 にマイグレーションを当てる
bun run dev            # 開発サーバー(http://localhost:5173)。画面と API(/api/*)の両方が動く
bun run deploy         # 手元からのデプロイ。ふだんは使わない(main へのマージで自動的にデプロイされる)
bun run cf auth login  # cf のその他のコマンドは `bun run cf ...` で実行する
```

- 表を変えるときは `packages/db/src/schema.ts` を直し、`packages/db` で `bun run generate` を実行して、マイグレーションを作る
- PR を main にマージすると、`deploy.yml` が本番に反映する(ADR 0041)。順番は、typecheck と test → 本番の D1 へのマイグレーション → Worker のデプロイ。結果は Slack に通知される
  - Slack(`#tg-c0mpiled-dev-notifications`)には 2 種類の通知が届く。マイグレーションを当てたとき(または失敗したとき)は、当てたマイグレーションの一覧。デプロイが終わったときは、成否と、前回のデプロイから今回までにマージされた PR のタイトルの一覧(リリース内容)
  - 通知は `scripts/notify-slack.sh` が、Worker の `/api/notifications/slack` を経由して送る(OpenTelemetry のトレースに残る。ADR 0058)。Worker が受け取れないときは、Slack に直接送る
  - PR の承認(または手でのマージ)が、デプロイとマイグレーションの承認を兼ねる。エージェントは PR を承認もマージもしない。手元から本番にデプロイやマイグレーションをしない
  - 自動でマージされたときは、`auto-merge.yml` が Deploy を起動する(`GITHUB_TOKEN` でのマージは、push で動くワークフローを起動しないため)。Terraform(`terraform.yml`)も同じ
  - マイグレーションは、デプロイ済みのコードが動き続けられる形で書く。列や表の追加はそのまま出してよい。改名や削除は、使うのをやめるコードを先にデプロイしてから、別の PR で行う
  - `apps/`、`packages/`、`bun.lock`、`mise.toml` が変わらないマージでは動かない。やり直すときは、Actions の画面から Deploy を手動で実行する
- PR を出すと、`preview.yml` が Worker Preview をデプロイし、URL を PR にコメントする。プレビューは本番とは別の D1(`c0mpiled-kfc-preview`)を共有する
- Developer Docs(`apps/dev-docs`)は、`bun run dev` で開発サーバーが動き、`bun run build` で `dist/` に出力する。main へのマージで `deploy.yml` の `dev-docs` ジョブがデプロイし、PR ではプレビューの URL が同じコメントに載る(ADR 0048)
  - 「MCP のツール」のページは、`packages/shared/src/mcp-tools.ts` から毎回生成する。手で書かない。ツールを変えるときは、この定義を直す
  - ページは日本語と英語で出す(ADR 0051)。日本語を `content/` に先に書き、英語を `content/en/` の同じパスに置く。日本語のページを直したら、`apps/dev-docs` で `bun run translate` を実行して英語を更新し、`blume.translations.json` もコミットする。英語が欠けているか古いと、`bun run test` が失敗する。`bun run translate` は、手元の Claude Code の CLI(`claude`)を使う。ページを足したときも実行する(手で書いた英語は、そのまま記録される)
  - ツールの説明文(`mcp-tools.ts` の `description`)を足すか変えたら、`apps/dev-docs/src/mcp-reference-en.ts` の英語も直す。英語がないと、生成が失敗する
  - `dev-docs` ジョブは、前回成功したデプロイから Developer Docs が変わったときだけデプロイする(`nx show projects --affected`)。`apps/dev-docs` のほか、`apps/api`(`openapi.json`)や `bun.lock` の変更でも変わったとみなす。Actions の画面から手動で実行すると、必ずデプロイする
  - デプロイした結果は、アプリとは別のメッセージで Slack に通知される。デプロイしなかったときは通知しない
- 受け渡しの MCP サーバーは `/api/mcp` で動く(ADR 0049)。手元では `bun run dev` のあと、`http://localhost:5173/api/mcp` につなぐ。ツールを足すときは、`packages/shared/src/mcp-tools.ts` の `available` を真にし、`apps/api/src/mcp.ts` にハンドラを書く
  - `report_result` には、ワークスペースごとの API キーが要る(ADR 0050、0052)。手元のキーは、`apps/api` で `bun run mcp:issue-key <workspace>` を実行し、表示された手順で手元の D1 に登録する。本番のキーの登録は、人が行う
- 決定の画面の「factory を起動」は、Claude Code の routine を起動する(ADR 0054)。routine の URL とトークンは Worker の secrets(`FACTORY_ROUTINE_URL`、`FACTORY_ROUTINE_TOKEN`)で、登録は人が行う。手元では `apps/web/.dev.vars` に書く。本物の routine の代わりに、手元のスタブの URL を書いてもよい
- リポジトリの secrets: `CLOUDFLARE_API_TOKEN` と `CLOUDFLARE_ACCOUNT_ID`(プレビューとデプロイ)、`SLACK_WEBHOOK_URL`(デプロイ結果の通知。Slack の Incoming Webhook の URL)、`NOTIFICATIONS_TOKEN`(通知を Worker 経由で送るときのトークン。ADR 0058)
- リポジトリの variables: `SENTRY_DSN`(エラー監視、ADR 0053)。プレビューとデプロイのビルドが、Worker とブラウザの両方に埋め込む。なければ Sentry に何も送らない

### タスクの実行

- タスクは Nx 経由で実行する(ADR 0023)。`build` / `typecheck` / `test` / `lint` はキャッシュされる
- 各プロジェクトのタスクは、そのプロジェクトの `package.json` の scripts に書く
- 変更の影響範囲だけを回すときは `bun nx affected -t typecheck`
- 依存を足すときはバージョンを固定する(`bun add --exact`)
- API(`apps/api/src/routes.ts`)を変えたら、`apps/web` で `bun run generate:api` を実行し、`apps/api/openapi.json` と `apps/web/src/generated/` をコミットする(ADR 0044)
- TypeScript の設定は、各プロジェクトの `tsconfig.json` で `tsconfig.base.json` を `extends` する。型チェックを厳密にするオプションを、プロジェクト側で緩めない
- `apps/web/src/` では shadcn/ui(ADR 0042)に寄せるルールを Lint で強制する(設定は `.oxlintrc.json`、`src/components/ui/` は対象外)
  - `ui/` に部品がある要素(今は `<button>`、`<input>`、`<textarea>`、`<label>`、`<hr>`、`<progress>`)を直接書かない。部品を足したら `react/forbid-elements` にも足す
  - `@base-ui/react` を直接 import しない。`@/components/ui/` の部品を使う
  - Tailwind の既定パレット(`text-gray-600` など)や `bg-[#fff]` のような色を書かない。`src/index.css` のトークン(`text-muted-foreground` など)を使う(`scripts/oxlint/shadcn-plugin.ts`)

### Git フックと CI

Lefthook(ADR 0021)が、変更した部分だけをチェックする。設定は `lefthook.yml`。

| フック | 対象 | 内容 |
|---|---|---|
| pre-commit | ステージしたファイル | 秘密情報のスキャン(Betterleaks)、フォーマット(自動で直して再ステージ)、Lint、`terraform fmt`(`.tf`。自動で直して再ステージ) |
| pre-push | main との差分の影響を受けるプロジェクト | typecheck、test、build(`nx affected`)。そのタスクを持たないプロジェクトは飛ばす。`origin/main` との差分が持ち込む未使用コード、重複、複雑さ(Fallow の `audit`)。`infra/` の Terraform が変わっていれば `terraform validate`(`scripts/terraform-validate.sh`) |

- フックを `--no-verify` で飛ばさない。失敗したら原因を直す
- CI(`.github/workflows/ci.yml`)でも同じチェックを回す: format の確認、lint、PR が持ち込む Fallow の指摘、影響を受けるプロジェクトの typecheck / test / build、Terraform の `fmt -check` と `validate`。秘密情報は `secret-scan.yml` がスキャンする
- PR では、差分の行のテストカバレッジが 80 % 以上あることも確かめる(`scripts/diff-coverage.ts`)。対象は `apps/` と `packages/` の `.ts` / `.tsx` で、テスト、`.d.ts`、`*.config.ts`、生成コード(`src/generated/`)は除く。どのテストからも読み込まれないファイルは、追加した行がすべて未カバーとして数えられる
- Fallow の設定は `.fallowrc.jsonc`。main にもともとある指摘では落ちず、差分で増えた指摘だけで落ちる。生成コード(`src/generated/`)と shadcn/ui の部品(`src/components/ui/`)の指摘は除いている
- 新しいプロジェクトには、`package.json` の scripts に `typecheck` / `test` / `build` を定義する

## エージェントのスキル(pstack)

[pstack-claude](https://github.com/michael-denyer/pstack-claude)(Lauren Tan の pstack の移植版)を使う。バージョンはタグで固定している。

- Claude Code: `.claude/settings.json` に登録してある。リポジトリを信頼すると、プラグインのインストールを確認される
- Codex: プロジェクト単位では登録できないので、各自で入れる

  ```bash
  codex plugin marketplace add michael-denyer/pstack-claude
  codex plugin add pstack@pstack-claude
  ```

- セッション開始時のフックが、複数ファイルにまたがる作業や設計判断を `pstack:poteto-mode` に回す。切りたいときは `/pstack:setup-pstack`
- pstack のスキルとこのファイルが食い違うときは、このファイルを優先する。特に「外に出る操作は人間の承認を待つ」は、pstack の「人間を待たずに進める」より優先する
- バージョンを上げるときは、`.claude/settings.json` の `ref` を新しいタグに変える。上げる前に `plugins/pstack/hooks/` の差分を確認する

### PR レビュー

PR をレビューするときは、pstack の次のスキルを使う。

| スキル | 見るもの |
|---|---|
| `/pstack:thermo-nuclear-review` | 差分のバグ、破壊的変更、セキュリティ、開発体験の悪化、feature flag の漏れ |
| `/pstack:thermo-nuclear-code-quality-review` | 保守性、構造、ファイルの肥大化、スパゲッティ化 |
| `/pstack:thermos` | 上の 2 つを並列に実行し、指摘をまとめる |
| `/pstack:blast-radius` | 差分の外で壊れうる箇所。安全だと言える根拠を、実際にコードを動かして確かめる |

- ふつうは `/pstack:thermos` を使う。片方の観点だけでよいときは、個別のスキルを使う
- 既存のコードの挙動に依存する変更や、小さいが影響範囲の読めない変更では、`/pstack:blast-radius` も使う
- 指摘を PR にコメントとして投稿するのは外に出る操作なので、人間の承認を待つ

### PR のスクリーンショット

画面の見た目を変える PR に before / after を載せるときは、プロジェクトのスキル `pr-screenshots`([.claude/skills/pr-screenshots/SKILL.md](.claude/skills/pr-screenshots/SKILL.md))の手順に従う。Codex など、スキルを読み込まないエージェントは、このファイルを直接読む。

- 画像は `scripts/pr-screenshots.sh <name> <image>...` で `assets/e2e-screenshots` ブランチに push する。このブランチはマージしない
- 画像の push と PR の本文の書き換えは外に出る操作なので、人間に頼まれてから行う

## やってはいけないこと

- API キー、トークン、`.env` をコミットする
- outcome ツリーや Gate の基準を、人間の合意なく変える
- 測り方の決まっていない機能を実装する
- `infra/` の Terraform を、plan の確認なしに apply する

## インフラ(Terraform)

- GitHub の設定は `infra/github/` で管理する。手順は [infra/github/README.md](infra/github/README.md)
- Cloudflare のリソース(D1)は `infra/cloudflare/` で管理する。手順は [infra/cloudflare/README.md](infra/cloudflare/README.md)。Worker 本体は Terraform ではなく `cf deploy` が管理する

- Terraform は `scripts/terraform.sh <module> <args>` から実行する。state は R2 にあり、認証情報はこのスクリプトが実行のたびに渡す(ADR 0043)。準備は [infra/README.md](infra/README.md)
- 秘密の値(API トークン、アクセスキーのシークレット)を、ファイルやコマンドの引数に平文で書かない

GitHub や Cloudflare の画面から設定を変えた場合は、Terraform 側にも反映する(反映しないと次の apply で戻る)。

## 未定(決まったら追記する)

- ビルド、テスト、Gate のコマンド(技術スタックは [docs/adr/](docs/adr/README.md) を参照)
- 模擬ユーザー(ペルソナ)の定義ファイルの形式
