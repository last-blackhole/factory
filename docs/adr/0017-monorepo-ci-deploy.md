# 0017. モノレポ構成、CI、デプロイ

- 決めた人: taiki

## 1. 背景、前提

プロダクト(Web、API)と factory(Controller、Gate、仮説、ペルソナ)を 1 つのリポジトリで扱う。パッケージ管理は Bun(ADR 0007)、基盤は Cloudflare(ADR 0002)である。

## 2. 要件

- フロントエンド、API、共有コードを分けつつ、型を共有できる
- 変更のあった部分だけをビルド・テストできる
- デプロイ先を増やさない

## 3. 決定事項

- モノレポ: Bun workspaces + Turborepo
- CI: GitHub Actions
- デプロイ: Cloudflare Workers(静的アセットと API)
- ディレクトリの分け方は実装時に決める

## 4. 決定の理由

- Bun workspaces はパッケージ管理と同じツールで済む
- Turborepo のキャッシュで、サンドボックスと CI のビルドとテストを短くできる
- GitHub Actions はリポジトリと同じ場所にあり、Gate を CI として回せる
- Workers に一本化すれば、API とフロントエンドを同じ仕組みでデプロイできる

## 5. 他の選択肢を選ばなかった理由

- **pnpm workspaces**: パッケージ管理を Bun にしたため
- **Cloudflare Pages / Vercel**: デプロイ先を Workers に一本化する

## 6. 棄却要件

なし
