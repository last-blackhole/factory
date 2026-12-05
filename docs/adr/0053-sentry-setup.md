# 0053. Sentry は Web と Worker の両方に入れ、DSN はビルドのときに渡す

- 決めた人: taiki

## 1. 背景、前提

[0018](0018-error-monitoring.md) で、エラー監視に Sentry(無料枠)を使うと決めた。この ADR は、その入れ方を決める。

- Web と API は 1 つの Worker として配信している([0040](0040-single-worker-web-and-api.md))。ブラウザの SPA と、Worker の Hono の両方でエラーが起きうる
- 本番は main へのマージで、プレビューは PR ごとに、GitHub Actions がデプロイする([0041](0041-deploy-on-merge.md))
- Sentry のプロジェクトはまだない。作るのは人間

## 2. 要件

- ブラウザと Worker の両方のエラーが Sentry に届く
- 本番とプレビューのエラーを分けて見られる。どのデプロイで起きたかがわかる
- Sentry の設定がない環境(手元、テスト、フォークからの PR)では、何も送らず、普段どおり動く
- 無料枠に収める

## 3. 決定事項

- **Worker**: `@sentry/cloudflare` の `withSentry` で、Worker の入口(`apps/api/src/index.ts`)を包む。Hono は、ハンドラが投げた例外を自分で受け止めて 500 を返すので、`app.onError` で `captureException` に渡してから、Hono の既定と同じ 500 を返す。`HTTPException` は送らない
  - `@sentry/cloudflare` は AsyncLocalStorage を使うので、Worker に `nodejs_compat` の互換フラグを付ける
- **ブラウザ**: `@sentry/react` を `main.tsx` で初期化し、React 19 の `createRoot` の `onUncaughtError` / `onCaughtError` / `onRecoverableError` につなぐ。TanStack Router のエラー境界が受け止めたエラーも、`onCaughtError` から届く
- **Sentry のプロジェクトは 1 つ**にし、ブラウザと Worker で同じ DSN を使う
- **設定は、ビルドのときに環境変数で渡す**。`SENTRY_DSN`、`SENTRY_ENVIRONMENT`(`production` / `preview`)、`SENTRY_RELEASE`(コミットの SHA)
  - DSN は、リポジトリの Actions の**変数**(`vars.SENTRY_DSN`)に置く。DSN はブラウザに配る値で、秘密ではない
  - Worker には `cloudflare.config.ts` が text の binding として渡す。ブラウザには `vite.config.ts` が `define` で埋め込む。ブラウザに渡すのは、この 3 つを名前で指定したものだけにする。今後 `SENTRY_AUTH_TOKEN` のような値を足しても、bundle に入らない
  - `SENTRY_DSN` がなければ、どちらの SDK も初期化しない
- 送るのはエラーだけにする。トレース、セッションリプレイ、ソースマップのアップロードは入れない

## 4. 決定の理由

- `withSentry` と React 19 のフックは、どちらも SDK が用意している標準の入口で、コードの変更が入口の数行で済む
- プロジェクトを 1 つにすると、人間が用意するものが DSN 1 つで済む。ブラウザと Worker のどちらで起きたかは、イベントの `platform` と SDK の名前で見分けられる
- 環境と SHA を付けるので、プレビューのエラーで本番の数字が汚れず、どの PR のどのコミットで起きたかを追える
- ビルドのときに渡すので、Worker の secret を別に管理しなくてよい。DSN を変えたら、次のデプロイで反映される

## 5. 他の選択肢を選ばなかった理由

- **`@sentry/hono` などの Hono 専用の連携**: Cloudflare 向けの `withSentry` だけで初期化とリクエストの計装ができ、足りないのは `onError` の 1 か所だけだった
- **`@sentry/cloudflare/request`(`nodejs_compat` を使わない入口)**: 互換フラグを付けない代わりに、リクエストごとに自分で包む必要がある。`nodejs_compat` を付けて困ることは今はない
- **DSN を Worker の secret にする**: 秘密ではない値に、デプロイとは別の手順が増える。ブラウザにはどのみちビルドのときに渡す必要がある
- **ブラウザと Worker で Sentry のプロジェクトを分ける**: 規模に対して、用意するものと見る場所が倍になる

## 6. 棄却要件

- **ソースマップのアップロード**: スタックトレースが圧縮後のコードのままになる。読めなくて困ったら、auth token を CI の secret に置いて足す
- **トレースとセッションリプレイ**: 無料枠を使い切りやすく、0018 の目的(エラーで使えなかったのかを切り分ける)には要らない
