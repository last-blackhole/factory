# Factory Architecture

Outcome Factory の技術構成。思想は [factory-vision.md](factory-vision.md)、規範は [principles/outcome.md](../principles/outcome.md)。

## 決定事項

| 項目 | 決定 |
|---|---|
| 前提 | すべてクラウドで完結し、どこからでも指示できる |
| 指示の入口 | **Slack**(1 スレッド = 1 セッション、人間の判断はボタン) |
| 基盤 | **Cloudflare** |
| 頭脳 | 切り替え可能な runner: `claude-code` / `codex` / `managed`(Claude Managed Agents) |
| 手 | Cloudflare Sandbox(全 runner で共通) |
| オーケストレーション | 固定パイプラインではなく、playbook + principle を持つオーケストレーター。Gate だけは決定的なチェックとして残す |
| 人間の承認 | ツール単位ではなく **PR の境界**(PR を出す/マージする/デプロイする) |

## 全体図

```
Slack(@factory 〇〇の完了率を上げたい --runner codex)
   ↓
Worker: Controller(Slack Events 受信・署名検証・runner 選択)
   ↓
Durable Object: Session(1 スレッド = 1 DO)
   │  状態保持 / イベントを Slack スレッドに中継 / サンドボックスの keep-alive(alarm)
   ↓
Workflow: Factory Run(永続ステップ)
   │  仮説 → Gate A → build → 模擬ユーザー → Gate B → [waitForEvent: Slack で承認] → deploy
   ↓
Sandbox(Containers): 共通の手
   │  git clone / dev server / Playwright(localhost)/ Gate スクリプト
   ├─ runner: claude-code  ─┐
   ├─ runner: codex        ─┼→ AI Gateway(キーはここで注入。費用とログを集約)
   └─ runner: managed      ─┘  ※ Managed Agents は Cloudflare の自前環境テンプレート経由
   ↓
GitHub(last-blackhole/factory: ブランチ・PR・CI)
   ↓
Workers(プロダクト公開・preview)/ D1・R2(Ledger・行動ログ・スクショ)
   ↑
Cron Trigger: Outer Loop(毎日 Ledger を読んで playbook・ペルソナを改善する PR)
```

## Cloudflare の部品

| 役割 | 部品 | メモ |
|---|---|---|
| Slack の窓口 | Workers | Slack 署名検証。3 秒以内に ack して後続は非同期 |
| セッション | Durable Objects | 1 スレッド 1 DO。ストリーム中継が途切れない |
| 工程の進行 | Workflows | `step.do` / `step.waitForEvent`(承認待ち)。待機中は同時実行枠を消費しない |
| 手 | Sandbox SDK(Containers) | Claude Code / Codex の公式ガイドあり。インスタンスは standard 系(例: 2 vCPU / 8 GiB) |
| 認証情報 | AI Gateway | サンドボックスにキーを置かない。Worker が外向き通信にだけ付与 |
| プレビュー | Worker → `container.getTcpPort(port).fetch()` | 認証は自前。期限付き共有リンクで実ユーザーに渡す |
| 模擬ユーザー | サンドボックス内 Playwright | dev server を localhost で直接触る(Browser Run は別用途) |
| 記録 | D1 / R2 | Ledger、行動ログ、スクリーンショット |
| Outer Loop | Cron Triggers | 毎日 |

## Runner インターフェース

すべての runner は同じ契約に従う。Controller と Workflow は runner の違いを知らない。

```ts
interface Runner {
  start(task: Task, sandbox: SandboxRef): Promise<RunId>;
  stream(run: RunId): AsyncIterable<FactoryEvent>; // Slack スレッドへ中継
  interrupt(run: RunId): Promise<void>;
  resume(run: RunId, message: string): Promise<void>;
}
```

| runner | 実行方法 | 認証 | 誰が呼べるか |
|---|---|---|---|
| `claude-code` | Sandbox 内で `claude --print --output-format stream-json ...` | AI Gateway(Anthropic API キー) | チーム |
| `codex` | Sandbox 内で `codex exec --json ...` | AI Gateway(OpenAI API キー) | チーム |
| `managed` | Managed Agents セッション、手は Cloudflare Sandbox | Anthropic API キー | チーム |
| `claude-code`(Max) | 同上 | 本人の OAuth トークン | **本人のみ** |
| `codex`(ChatGPT) | 同上 | 本人のログイン | **本人のみ** |

- デフォルトは AI Gateway 経由の API キー
- サブスクリプション認証は Cloudflare 公式ガイドの対象外で、認証情報がサンドボックスに入る。利用規約の確認が前提で、使う場合も本人専用(パーソナル runner)にする

## runner 非依存にするためのルール

1. **factory の魂はリポジトリに置く:** principle と playbook は `AGENTS.md` と `principles/`。`CLAUDE.md` は `AGENTS.md` を参照するだけ
2. **Gate はスクリプト:** `npm run gate:a` / `npm run gate:b` / 模擬ユーザー実行。runner の独自機能(Managed Agents の Outcomes など)には依存しない
3. **承認は PR の境界:** runner はブランチ内では自由に作業する(元に戻せる)。外に出る操作だけ Slack で承認
4. **計測は build の受け入れ条件:** 仮説の行動イベントが発火しなければ CI で落とす

## リスクと対策

| リスク | 対策 |
|---|---|
| サンドボックス内の処理は「活動」と見なされず、タイムアウト(最大 6 時間)で止まる | Durable Object の alarm で keep-alive。作業結果は都度 git push / R2 |
| コンテナ停止でファイルが消える | ブランチに push、必要ならスナップショット |
| Managed Agents 用テンプレートが alpha | 本命は `claude-code` / `codex`。`managed` は動けば使う |
| headless 実行は承認を全スキップする設定 | 通信先を AI Gateway と GitHub に絞った隔離環境 + PR 境界の承認 |
| プレビューに認証がない | 期限付き共有リンク、別ホスト名で配信 |

## 必要なアカウント・準備

- [ ] Cloudflare: Workers Paid プラン($5/月)
- [ ] AI Gateway: Anthropic / OpenAI の API キー登録
- [ ] Slack App 作成(Bot トークン、Events API の URL)
- [ ] GitHub: last-blackhole/factory に push と PR 作成ができるトークン(または GitHub App)

## 火曜までの spike

1. Sandbox で Claude Code を headless 実行し、リポジトリを変更して diff を返す(Cloudflare 公式の coding agent runner ガイドに沿う)
2. 同じ Sandbox で dev server を起動し、Playwright で操作して行動ログを取る
3. Slack のメンションから 1 → 2 を起動し、経過をスレッドに流す
4. runner を `codex` に切り替えて同じことが通るか確認する

## 参考

- Ubie「Software Factory の先へ」(Zenn, 2026-11-12): Sandbox-as-a-tool、playbook / principle、Outer Loop、パーソナル / チームエージェント
- Cloudflare Sandbox SDK: coding agents(Claude Code / Codex / Claude Managed Agents)、previews、lifetime
- Claude Managed Agents: environments、tools(permission policy)、outcomes、scheduled deployments
