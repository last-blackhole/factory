# 0002. factory の基盤を Cloudflare にする

- 決めた人: taiki

## 1. 背景、前提

runner(頭脳)を切り替え可能にする(ADR 0003)と、Claude Code と Codex はハーネスだけを提供するので、サンドボックス(手)を自分たちで用意する必要がある。Claude Managed Agents だけはサンドボックス込みなので、そのままでは手が runner ごとに分かれる。

この決定は公式ドキュメントの調査に基づく。実機では未検証で、spike(Issue #6〜#9)で確かめる。

## 2. 要件

- 3 つの runner が同じサンドボックスで動く
- 長時間の実行と、途中での対話・承認待ちに耐える
- サンドボックス内の dev server をプレビューとして人に見せられる
- 認証情報をサンドボックスの中に置かない
- 2 人・1 週間で立ち上げられ、費用が小さい

## 3. 決定事項

factory の基盤を Cloudflare にする(Workers Paid プラン)。

| 役割 | 部品 |
|---|---|
| Slack の窓口(Controller) | Workers |
| セッション(1 スレッド = 1 つ) | Durable Objects |
| 工程の進行と承認待ち | Workflows |
| 手(サンドボックス) | Sandbox SDK(Containers) |
| 認証情報の注入、費用とログの集約 | AI Gateway |
| 記録 | D1 / R2 |
| 定期実行(Outer Loop) | Cron Triggers |
| プロダクトの公開 | Workers |

## 4. 決定の理由

- Claude Code、Codex、Claude Managed Agents のそれぞれに、Cloudflare のサンドボックスで動かす公式ガイドがある。手を 1 つに統一できる
- Durable Objects と Workflows で、長時間の実行、ストリームの中継、承認待ち(`waitForEvent`)を扱える
- AI Gateway 経由にすると、API キーをサンドボックスに渡さずに済む
- プロダクト本体(ADR 0010、0017)も同じ基盤に載る
- 受け入れたトレードオフ:
  - 覚える部品が多い
  - サンドボックスの寿命を自分で管理する必要がある(サンドボックス内の処理は活動と見なされない。無活動タイムアウトは最大 6 時間。停止でファイルは消える)
  - Managed Agents 用の公式テンプレートは alpha 版

## 5. 他の選択肢を選ばなかった理由

- **GitHub Actions を手にする**: Managed Agents だけ別の手になる。長時間の対話に向かず、プレビューには別途デプロイが必要
- **Claude Managed Agents のクラウドサンドボックスだけを使う**: 機能は足りるが、runner を切り替えられない
- **自前の基盤(Agent SDK + Cloud Run など)**: 基盤づくりだけで 1 週間が終わるおそれがある

## 6. 棄却要件

- **クラウド間の可搬性**: 今回は Cloudflare に寄せ切る
