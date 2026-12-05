# 0053. PR の作成から本番への反映までを、手元のマシンを使わずに通す

- 決めた人: taiki

## 1. 背景、前提

factory は持ち込みであり、使う人の coding agent が `AGENTS.md` と CI を読み込んで factory になる(ADR 0038)。合否は CI の Gate が決め、検証は生成とは別のセッションで行う(ADR 0034)。承認は PR の境界で行い、承認と CI の成功で自動でマージされ、マージで本番に反映される(ADR 0041、0047)。

ところが、1 つの PR を通すのに、今も誰かの手元のマシンが要る。

| 工程 | 今 | 困ること |
|---|---|---|
| 実装 | 手元の Claude Code、Codex | マシンを開いていないと進まない |
| Developer Docs の英訳 | 手元の `claude` CLI で `bun run translate`(ADR 0051) | 英訳が古いと CI が落ちるが、CI では直せない |
| 独立した検証、模擬ユーザー | 手元(ADR 0034、Issue #7) | 検証の証拠が手元に残り、PR から見えない |
| PR のスクリーンショット | 手元(`pr-screenshots` スキル) | 人が頼まないと撮られない |
| push 前のチェック | 手元の Lefthook(ADR 0021) | CI でも同じチェックを回しているので、なくても困らない |

また、PR のプレビューは 1 つの D1(`c0mpiled-kfc-preview`)を共有している。マイグレーションを含む PR があると、その表の変更がほかの PR のプレビューにも当たり、壊すことがある。

`docs/factory-status.md` は、工程 03 と 04 が「十分」と言える条件を、決定が人の手作業の補いなしに通ることとしている。手元のマシンが要るあいだは、この条件を満たせない。

## 2. 要件

- PR を作るところから本番への反映までを、手元のマシンを使わずに通せる。人が行うのは、PR を見て承認することだけ
- 使う人が、いま使っている coding agent をそのまま使える(ADR 0038)
- 合否は CI の Gate だけが決める。agent の判定は証拠にとどめる(ADR 0034)
- 検証のセッションには、生成したときの会話の履歴を渡さない(ADR 0034)
- PR のプレビューは、ほかの PR の変更に影響されない
- 承認されたコミットだけがマージされる(ADR 0047)
- CI で agent を動かす費用に上限がある(ADR 0033)

## 3. 決定事項

### 全体の流れ

```
Last Blackhole の決定 ──「factory を起動」ボタン(ADR 0054)
   ↓
① 実装: Claude Code のクラウドセッション(routine)
   │  setup script で mise install と bun install → AGENTS.md に従って実装 → ブランチを push、PR を作る
   │  → report_result で PR の URL を返す
   ↓ pull_request(push のたび)
② GitHub Actions
   ├ ci.yml(既存): format、lint、Fallow、typecheck、test、build、差分のカバレッジ ← 合否はここだけ
   ├ docs-sync(新規): bun run translate を実行し、英訳の差分を PR のブランチにコミットする
   ├ preview.yml: Worker Preview と、PR 専用の D1 へのマイグレーション
   │    └ verify(新規。preview のあと): 別のセッションの Claude Code(claude-code-action)
   │         渡すのは、決定、仕様、ブランチ、プレビューの URL だけ
   │         Playwright で模擬ユーザーを動かし、本番との before / after を撮る
   │         画像は assets/e2e-screenshots ブランチに push し、PR にコメントする(証拠。合否には入れない)
   └ Gemini Code Assist(ADR 0022): 別のモデルによるレビュー
   ↓
③ 人: PR を見て承認する
   ↓
④ auto-merge.yml → deploy.yml → Slack に通知(ADR 0041、0047)
   ↓
⑤ PR を閉じたとき(新規): プレビューと PR 専用の D1 を消す
```

### 実装: Claude Code のクラウドセッション

- 実装する agent は、Claude Code のクラウドセッションで動かす。手元の Claude Code と同じく、`AGENTS.md` を読んで動く
- セッションは、Last Blackhole の画面から起動する。起動の仕方と、PR の URL の返し方は ADR 0054 で決める
- リポジトリ側に用意するのは、クラウドの環境の setup script(mise install、bun install)だけにする。Codex などほかの agent のクラウド実行でも、同じ手順で動くようにする
- push 前のチェック(Lefthook)が動かなくても、同じチェックを CI で回すので、合否は変わらない

### プレビュー: PR ごとの D1

- PR ごとに D1(`c0mpiled-kfc-pr-<PR の番号>`)を作り、その PR のマイグレーションだけを当てる。プレビューの Worker はこの D1 につなぐ
- PR を閉じたとき(マージを含む)に、プレビューと D1 を消す
- PR ごとの D1 は短命なので、Terraform では管理しない。Actions から cf CLI で作って消す(ADR 0039)。共有の `c0mpiled-kfc-preview` は、移行が済んだら消す

### 英訳: CI でコミットする

- PR に Developer Docs の日本語の変更があれば、CI が `bun run translate` を実行し、英訳と `blume.translations.json` を PR のブランチにコミットする
- bot が push すると、それまでの承認は無効になる(ADR 0047)。英訳のコミットは push のたびに走るので、人が承認する前に済む

### 検証: 別のセッションで、プレビューに対して行う

- プレビューのデプロイが終わったら、claude-code-action で Claude Code を新しく起動する。渡すのは、決定、仕様、ブランチ、プレビューの URL だけで、生成したときの会話の履歴は渡さない(ADR 0034)
- 検証の agent は、Playwright で模擬ユーザーを動かし、本番とプレビューの before / after を撮る。結果は PR のコメントとして残す
- 画像は `assets/e2e-screenshots` ブランチに置き、PR のブランチには push しない。承認を無効にしないため
- 検証の結果は証拠であり、合否には入れない。合否は CI の Gate だけが決める(ADR 0034)

### 費用

- CI で agent を動かすために、`ANTHROPIC_API_KEY` をリポジトリの secrets に入れる
- PR 1 件あたりの上限を決め、claude-code-action のターン数の上限として設定する。上限の値は、実際に動かした費用を見て決める

### 測り方

- PR 1 件あたり、人が手元のマシンで実行したコマンドの数。目標は 0
- PR を開いてから、プレビューと検証の証拠が PR に揃うまでの時間

### 図

全体の流れ、実行の状態、部品のつながりの図は [docs/design/cloud-pr-lifecycle.md](../design/cloud-pr-lifecycle.md) にある。

## 4. 決定の理由

- 実装をクラウドセッションに移しても、使う人の coding agent をそのまま使う形は変わらない(ADR 0038)。Last Blackhole が実行環境をホストすることもない
- 英訳、検証、スクリーンショットを CI に移すと、手元でしかできなかった作業が、PR の上で毎回同じように行われ、その結果が PR から見える
- 検証を CI の別のジョブにすると、生成の会話の履歴が検証に渡らないことを、playbook の指示ではなく仕組みで守れる(ADR 0034)
- PR ごとの D1 にすると、ある PR のマイグレーションが、ほかの PR のプレビューを壊さなくなる
- 受け入れたトレードオフ:
  - CI で agent を動かす費用が、PR の数に比例してかかる
  - bot のコミットが PR のブランチに入る。英訳だけに限り、承認の前に済むようにする
  - クラウドの環境から、mise が Bun や Terraform を取ってこられるかは、まだ確かめていない。最初の PR で確かめる
  - PR ごとの D1 は、Terraform の管理の外にできる。閉じた PR の D1 が消えなかったときは、手で消す必要がある

## 5. 他の選択肢を選ばなかった理由

- **実装を GitHub の `@claude`(claude-code-action を Issue から起動)で行う**: 起点が Issue になり、Last Blackhole の画面からの起動と流れがつながりにくい。agent が Claude Code に固定され、使う人の agent をそのまま使う形から外れる
- **実装を自分たちの Cloudflare Sandbox で動かす**: factory をホストしないと決めた(ADR 0038)
- **プレビューの D1 を共有のままにする**: マイグレーションを含む PR が増えるほど、ほかの PR のプレビューが壊れやすくなる
- **PR ごとの D1 を Terraform で管理する**: PR の開閉のたびに apply が要り、承認の流れ(ADR 0045)とも合わない
- **英訳が古ければ CI を落とすだけにする(今のまま)**: 直すのに手元の `claude` CLI が要り、手元のマシンを使わない要件を満たせない
- **検証の agent の判定を合否に入れる**: agent の自己判定を合否にしない(ADR 0034)

## 6. 棄却要件

- **Codex など、Claude Code 以外の agent で検証する**: 検証のジョブは claude-code-action だけで作る。実装する agent とは別のセッションであればよく、ほかの agent への切り替えは必要になってから考える
- **MCP の API キーの発行(ADR 0050)を CI に移す**: PR ごとの作業ではなく、本番のキーの登録は人が行うと決めているため
- **フォークからの PR でも同じ流れを通す**: フォークからの PR には secrets が渡らない。今はリポジトリの中のブランチからの PR だけを対象にする
