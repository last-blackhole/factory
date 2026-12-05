# infra/github

`last-blackhole/factory` の GitHub 設定を Terraform で管理する。

## 管理しているもの

- マージ方法: squash merge のみ(PR タイトルと本文で squash)
- マージ後にブランチを自動削除
- Dependabot: 脆弱性のアラートと、その修正 PR(バージョン更新は Renovate の担当。設定はリポジトリ直下の `renovate.json`)
- main の保護ルールセット `protect-main`(`enable_main_ruleset`、既定は有効)
  - main への直接の push、force push、削除を禁じ、PR からの squash merge だけを許す
  - GitHub Free では、ルールセットは public リポジトリでしか使えない。private に戻すときは `false` にする

## 使い方

準備(1 回だけ)は [infra/README.md](../README.md)。リポジトリのルートで実行する。

```bash
scripts/terraform.sh github init
scripts/terraform.sh github plan
scripts/terraform.sh github apply
```

- 既存のリポジトリは `import` ブロックで取り込む。作り直しはしない(`prevent_destroy`)
- state は R2 の `c0mpiled-kfc-terraform-state` の `github/terraform.tfstate`(ADR 0043)
- 変更は必ず `plan` を確認してから `apply` する
