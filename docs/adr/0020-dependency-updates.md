# 0020. 依存関係の更新: Renovate と Dependabot

- 決めた人: taiki

## 1. 背景、前提

依存パッケージは、エージェントが足していくので増えやすい。更新と脆弱性への対応を人手で追うのは難しい。Renovate と Dependabot は、どちらもバージョン更新の PR を出せるので、両方に同じ仕事をさせると PR が重複する。

## 2. 要件

- 依存の更新が、PR として自動で届く
- 脆弱性のある依存に気づける
- 同じ更新の PR が二重に出ない
- PR のタイトルが Conventional Commits に沿う(ADR 0006)

## 3. 決定事項

- Renovate と Dependabot の両方を入れ、役割を分ける
  - **Renovate**: バージョン更新の PR(設定は `renovate.json`)
  - **Dependabot**: 脆弱性のアラートと、その修正 PR(リポジトリ設定。`infra/github/` の Terraform で管理)
- Dependabot のバージョン更新(`.github/dependabot.yml`)は使わない
- Renovate の脆弱性対応の PR は無効にする
- 自動マージはしない。マージは人間が承認する(ADR 0005)

## 4. 決定の理由

- 役割を分ければ、PR が重複しない
- Renovate は Bun、Terraform、GitHub Actions、mise をまとめて扱える
- Dependabot のアラートは GitHub の標準機能で、追加のアプリなしに使える
- 受け入れたトレードオフ: Renovate を使うには、org に Renovate の GitHub App を入れる必要がある

## 5. 他の選択肢を選ばなかった理由

- **Renovate だけ**: GitHub 標準の脆弱性アラートも使いたい
- **Dependabot だけ**: バージョン更新は Renovate に任せる
- **両方でバージョン更新をする**: 同じ更新の PR が二重に出る

## 6. 棄却要件

- **更新 PR の自動マージ**: 今回は入れない
