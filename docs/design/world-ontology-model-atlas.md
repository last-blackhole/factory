# World Ontology: Model atlas

2026-12-05 の依頼「World Ontology に、Org Ontology 的な見た目で Model atlas を入れる」に基づく。参照データの扱いは [ADR 0037](../adr/0037-model-atlas.md) に従う。

## 目的と確認方法

根拠と比較を見てから設計を判断する、という既存の行動方針に、先行サービスのモデルを調べる導線をつなぐ。世界のサービスの画面を模倣する前に、同じテーマのオブジェクト・属性・操作・関係を公式資料と照合して比べられるようにする。ビジネス指標や Gate の基準は変更しない。

今回の受け入れ確認は、収録した5テーマについて、テーマ選択 → 3サービスの切り替え → オブジェクトの詳細 → 公式出典までを画面の中でたどれること。API名による検索と、該当なしから検索解除までの一往復も確認する。画面テストとブラウザで確かめる。実ユーザーの効果判定は、この受け入れ確認とは別に、人が指標・閾値・判定日を決める。

画面では公式の API 名を原語で表示し、日本語の呼び方は「表示名」として併記する。記録や埋込型のように操作を収録していない場合は、その旨を明記する。比較文中に登場する他社名だけで誤って検索に一致しないよう、検索対象はテーマ名と各モデル自身の説明・定義・出典にする。

## 見た目と操作

| 項目 | 方針と根拠 |
|---|---|
| 保つもの | `index.css` の紙色の背景、白い面、青いアクセント、既存の書体と罫線。`PageHead`、shadcn/ui、Org Ontology の ER 図・ドラッグ・ズーム・キーボード操作を再利用 |
| 調整するもの | 左にテーマとオブジェクト、右にサービス比較と図、その下に詳細と出典を配置。業務で比較する静かな画面にする |
| 未指定 | 新たな色・書体・ロゴは定義せず、既存のトークンを継承 |
| 使用状況 | 日本語・英語。デスクトップでは2列、狭い画面では縦に積み、ページ全体の横スクロールを避ける |

## 範囲と判断の記録

- 作る: 提供された5テーマ・各3モデルを、公式資料の URL と確認日つきで収録する。JSON を共有パッケージの Zod スキーマで検証する。
- 再利用する: Org Ontology の `OntologyCanvas`、レイアウト、ビューポート制御。別の図エンジンや依存は足さない。
- 作らない: 実行時の LLM 調査、再調査、保存、共有リンク。ADR 0037 に沿ってレビュー可能な参照データの表示に絞る。
- 参照元: [Model atlas の参考資料](https://claude.ai/artifact/8t3GwvWoyHGUw8hnw4csNn)、[atlas の参考画面](https://claude.ai/artifact/M4x8oDYRYgSbD8mzFP28fU#atlas)、依頼文の画面内容。公式資料で裏付けられない細部は断定しない。

## ロゴ

追加依頼に基づき、比較カードに実際のサービスのロゴを表示する。公式サイト・ブランド資料・公式配信 CDN から取得した原本を `apps/web/public/model-atlas-logos/` に保存し、`sources.json` にサービス名、画像ファイル、元の画像 URL、出典ページ、商品・会社・標準の区分を残す。

商品のロゴが公開されている場合は商品を表すものを優先し、会社ロゴを使う場合は出典の横に「提供会社のロゴ」と表示する。色・比率を変えず、ロゴは比較対象を識別するために使う。画面の「ロゴの出典」から元の公式ページを確認できる。

見た目の大きさは、ファイル全体ではなくロゴ本体の領域を基準にする。`ServiceLogo.tsx` に原画像のサイズと可視領域を記録し、CSS で余白だけを表示枠の外に逃がす。40px 高の共通枠で縦中央に置き、ロゴ本体は最大136px幅・28px高に収める。画像原本は加工しない。

公開サービスのモデルを理解するための抜粋であり、各サービスの完全なスキーマや、相互に同じ意味を持つことを保証するものではない。更新は参照 JSON を変更する PR で行う。

## 2026-12-05: Callwell の競合と音声 AI 基盤を追加

依頼された7社は初回の5テーマ・15モデルに含まれていなかった。既存データを保ち、次の2テーマ・7モデルを追加する。全体は7テーマ・22モデルになる。

| テーマ | 収録するサービス | 資料の範囲 |
|---|---|---|
| Callwell の競合：AI 応対と有人支援 | Sierra、Decagon、Cresta、Liberate | 公開製品資料から、担当する仕事と構成要素を整理 |
| 音声 AI エージェントの基盤 | Vapi、Retell AI、Bland AI | 公開 API のモデルと、YC の公式ディレクトリ |

### 調査で更新した比較

- Sierra は [Live Assist](https://sierra.ai/product/live-assist)、Decagon は [Decagon Assist](https://decagon.ai/blog/decagon-assist) により人の担当者も支援する。Cresta は [Agentic Assist](https://cresta.com/agentic-assist) に加え [AI Agent](https://cresta.com/ai-agent) の自律応対も提供する。「Sierra と Decagon は代替、Cresta は支援だけ」とは記載しない。
- Liberate は保険の [事故受付](https://www.liberate.ai/claims/fnol) を自動化し、[Guidewire 連携](https://www.liberate.ai/blog/new-voice-fnol-accelerator-from-liberate-debuts-on-guidewire-marketplace-and-deepens-liberates-insurance-domain-roots) では契約照合、請求作成・提出、必要時の有人への引き継ぎを扱う。
- YC の公式ディレクトリで、[Vapi は W21](https://www.ycombinator.com/companies/vapi)、[Retell AI は W24](https://www.ycombinator.com/companies/retell-ai)、[Bland AI は S23](https://www.ycombinator.com/companies/bland-ai) と確認した。「YC の人なら誰でも知っている」という知名度の評価は資料から確かめられないため収録しない。
- Callwell の保険オペレーター支援という狙いは自社の仮説として扱い、競合に同様の機能がないとは断定しない。時給15ドルという訴求も、検証済みの市場データとしては載せない。

### 公開製品モデルと API モデル

Sierra・Decagon・Cresta・Liberate の今回の資料では、公開 API のフィールド名・型を確認できなかった。公開製品ページが説明する Agent、AOP、支援エージェント、保険の受付などを `basis: product` として記録し、画面に「公開製品モデル」と確認範囲を常時表示する。属性・操作の文字列は資料上の構成と能力の説明であり、DB のカラムや API 型としては扱わない。API の存在自体を否定するものではない。

Vapi・Retell AI・Bland AI は `basis: api` として公開 API の定義を抜粋する。Retell は応答エンジンの `retell-llm` 型に限定し、Bland の発信はリクエストと明記してレコードの応答と混同しない。公式資料で確定しない関係の多重度は空欄にする。

7社のロゴも公式配信元から追加し、既存の光学サイズ調整に原寸と可視領域を登録する。Sierra のブランド名・ロゴに伴うリンク条件に合わせ、公式出典とロゴ出典にホームページへのリンクを置く。

受け入れ確認は、7社それぞれを検索して図・公式出典・ロゴまでたどれること、公開製品モデルの注記が API モデルと区別できること、日英を切り替えても選択と検索を保てることとする。既存の outcome と Gate の基準は変更しない。
