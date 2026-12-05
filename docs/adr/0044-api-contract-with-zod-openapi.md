# 0044. API の契約を @hono/zod-openapi で定義し、Web のクライアントを orval で生成する

- 決めた人: taiki

## 1. 背景、前提

API は Hono(ADR 0010)で、Web は Hono の型付きクライアント(`hc<AppType>`)で呼んでいる(ADR 0040)。入力の検証には `@kfc/shared` の Zod のスキーマを使っている。

ただし、API の形(パス、入力、応答)はハンドラの中にしか書かれていない。factory のエージェントや模擬ユーザーが API を使うには、コードを読むしかない。

この ADR は、ADR 0040 のうち「Web は Hono の型付きクライアントで API を呼ぶ」を置き換える。

## 2. 要件

- API の形を、コードと食い違わない機械可読な文書として出す
- Web は、その文書から作った型と React Query のフックで API を呼ぶ
- `@kfc/shared` の Zod のスキーマを、そのまま使い回せる
- 文書と生成したコードが古くなったら気づける

## 3. 決定事項

- ルートは `@hono/zod-openapi` の `createRoute` で定義し、`apps/api/src/routes.ts` にまとめる。ここが API の契約になる。各ルートに `operationId` を付ける
- アプリは `OpenAPIHono` にし、`.openapi(route, handler)` で実装する。応答も、定義したステータスコードとスキーマに型で縛る
- OpenAPI 3.1 の文書を `GET /api/openapi.json` で返す。同じ文書を `apps/api/openapi.json` にも書き出し、コミットする
- Web のクライアントは orval で `apps/web/src/generated/api.ts` に生成し、コミットする。React Query のフックと fetch を使う。fetch は `src/fetcher.ts` を通し、2xx 以外は例外にする
- API を変えたら `apps/web` で `bun run generate:api` を実行する。`apps/api/openapi.json` が古いと、API のテストが落ちる
- Swagger UI などの閲覧画面は入れない

## 4. 決定の理由

- ルートの定義から検証と文書の両方が作られるので、文書とコードが食い違わない
- 文書をファイルとしてコミットすると、エージェントがサーバーを起動せずに API の形を読める
- orval は React Query のフック(クエリキーを含む)まで生成するので、Web が手で書くコードが減る
- 生成したコードをコミットすると、ビルドや型チェックの前に生成の手順が要らない
- 受け入れたトレードオフ:
  - API を変えたら、生成を忘れずに実行する必要がある。`openapi.json` はテストで確かめるが、`generated/api.ts` が古いことは型チェックで気づくまで分からない
  - 生成したコードには使わない関数も含まれ、差分の行のカバレッジを少し下げる
  - JSON でない本文は、400 ではなく 415 で拒否される

## 5. 他の選択肢を選ばなかった理由

- **hc(Hono の型付きクライアント)のまま**: 型は共有できるが、Hono 以外から使える文書にならない。React Query のフックも手で書くことになる
- **hono-openapi(rhinobase)**: ミドルウェアで説明を足す方式で、検証と文書の定義が分かれやすい。Hono 公式の middleware にそろえる
- **openapi-typescript + openapi-fetch**: 型と fetch だけで、React Query のフックは手で書くことになる
- **OpenAPI を手で書く**: コードと食い違う

## 6. 棄却要件

- **閲覧画面(Swagger UI、Scalar)**: 使う人が決まってから入れる
- **生成したコードが古いことを CI で直接確かめる**: 型チェックとテストで足りるかを見てから決める
