# infra/cloudflare

Cloudflare のリソースを Terraform で管理する。基盤を Cloudflare にする決定は ADR 0002。

## 管理しているもの

| リソース | 名前 | 用途 |
|---|---|---|
| D1 | `c0mpiled-kfc` | 本番。プロダクトの表と Ledger。`cf deploy` が作った既存のものを `import` で取り込む |
| D1 | `c0mpiled-kfc-preview` | PR ごとのプレビューが共有する。本番とは別 |

## 管理していないもの

- **Worker 本体(コード、静的アセット、バインディング)**: `cf deploy` が持つ。設定は `apps/web/cloudflare.config.ts`、デプロイは `.github/workflows/deploy.yml`(どちらも PR #35 で入る)。Terraform でも管理すると、デプロイのたびに差分が出る
- **D1 の表**: マイグレーション(`packages/db/migrations`)が持つ
- **まだ使っていない部品**(Durable Objects、Workflows、Sandbox、AI Gateway、R2): 使い始めるときに足す。Durable Objects と Workflows は Worker の設定で宣言するので、ここには来ない

本番の Worker は D1 を名前で探す。ここの名前と `cloudflare.config.ts` の名前を変えるときは、両方を同時に変える。

プレビューは D1 を ID で結びつける(名前だけでは、クエリがすべて失敗する)。プレビュー用の D1 を作り直したときは、`cloudflare.config.ts` の `PREVIEW_DB_ID` を、出力の `d1_preview_id` に合わせる。

## 使い方

ふだんは GitHub Actions(`.github/workflows/terraform.yml`、ADR 0045)が実行する。

- PR で `infra/cloudflare/` を変えると、`plan` が走る。結果は PR の Terraform のジョブのサマリーに出る
- plan を確認してから PR をマージする。マージが apply の承認になる。main で plan を作り直して apply する
- main の apply をやり直すときは、Actions の画面から Terraform のワークフローを手動で実行する

手元で実行するときの準備(1 回だけ)は [infra/README.md](../README.md)。リポジトリのルートで実行する。main と違う変更を手元で apply すると、次の CI の apply で戻る。

```bash
scripts/terraform.sh cloudflare init
scripts/terraform.sh cloudflare plan
scripts/terraform.sh cloudflare apply
```

- 初回の `plan` は、本番の D1 が「import」、プレビューの D1 が「create」になるはず。本番に「replace」や「destroy」が出たら apply しない(`prevent_destroy` でも止まる)
- state は R2 の `c0mpiled-kfc-terraform-state` の `cloudflare/terraform.tfstate`(ADR 0043)
- 変更は必ず `plan` を確認してから `apply` する
