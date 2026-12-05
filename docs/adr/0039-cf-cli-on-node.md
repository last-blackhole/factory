# 0039. Cloudflare の操作は cf CLI で行い、cf だけ Node.js で動かす

- 決めた人: taiki

## 1. 背景、前提

プロダクトは Cloudflare Workers に載せる(ADR 0010、0017)。Web と API は 1 つの Worker としてデプロイする。Hono が `/api/*` を受け、それ以外は Web のビルド結果を静的アセットとして返す。

実行環境は Bun で、`bunfig.toml` の `run.bun = true` により、スクリプトとツールはすべて Bun の上で動く(ADR 0007)。

Cloudflare の CLI には、Wrangler と、新しい cf CLI(`cloudflare.config.ts` で設定する。バージョンは `1.0.0-rc.7`)がある。cf CLI は Bun の上では `cloudflare.config.ts` を読み込めず、Node.js 22.18 以上を必要とする。

## 2. 要件

- 開発、ビルド、デプロイ、プレビューを 1 つの CLI で扱える
- 設定に型が付く
- Nx(ADR 0023)と CI から同じコマンドで動く

## 3. 決定事項

- Cloudflare の操作には cf CLI を使う。設定は `apps/web/cloudflare.config.ts` に書く(置き場所は ADR 0040)。Wrangler の設定ファイルは置かない
- ビルドは Cloudflare Vite plugin(2.0 の RC)が行う
- Node.js を `mise.toml` に加え、バージョンを固定する
- cf を呼ぶスクリプトは `apps/web/cf-node.sh` を経由させる。このスクリプトは、mise で固定した Node.js を PATH の先頭に置いてから cf を実行する。それ以外は、これまでどおり Bun で動かす(ADR 0007 は変えない)
- ローカルの D1 は、固定の ID(`cloudflare.config.ts` の `LOCAL_DB_ID`)で開く。`bun run migrate:local` と `bun run dev` が同じデータベースを使う

## 4. 決定の理由

- `cloudflare.config.ts` は TypeScript なので、バインディングの型が Worker のコードまでつながる
- `cf previews deploy` で、ブランチごとのプレビューを出せる
- `run.bun = true` のとき、`bun run` は PATH の先頭に、中身が Bun である `node` を置く。`mise exec` だけでは、mise のツールがすでに PATH にある環境(CI)でこれを避けられなかった。Node.js のパスを明示して先頭に置けば、cf は Node.js で動く。ローカルと CI で、Nx 経由の typecheck と build が通ることを確認した
- 受け入れたトレードオフ:
  - cf CLI と Vite plugin 2.0 は RC 版で、コマンドや設定が変わるおそれがある
  - 実行環境が Bun と Node.js の 2 つになる
  - スクリプトが mise に依存する

## 5. 他の選択肢を選ばなかった理由

- **Wrangler**: 安定しているが、設定に型が付かない。新しいプロジェクトには cf CLI が案内されている
- **`run.bun = true` をやめて、すべて Node.js で動かす**: ADR 0007 を変えることになり、影響が大きい

## 6. 棄却要件

- **実行環境を Bun だけにする**: cf CLI が Bun に対応するまでは満たせない
