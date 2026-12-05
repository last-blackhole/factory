# 0010. バックエンドの構成

- 決めた人: taiki

## 1. 背景、前提

SPA(ADR 0008)には API が必要である。factory の基盤は Cloudflare(ADR 0002)で、プロダクトも同じ基盤に載せたい。

## 2. 要件

- Cloudflare Workers で動く
- フロントエンドと型を共有できる
- サンドボックスの中でも同じ構成で開発できる
- 運用するサービスの数を増やさない

## 3. 決定事項

| 項目 | 決定 |
|---|---|
| API サーバー | Cloudflare Workers + Hono |
| DB | D1(SQLite) |
| ORM | Drizzle |
| ファイル保存 | R2 |

## 4. 決定の理由

- Hono は Workers との相性がよく、型付きのクライアントでフロントエンドと型を共有できる
- D1 と R2 は Cloudflare の中で完結し、アカウントや認証情報が増えない
- Drizzle は D1 に対応していて軽い

## 5. 他の選択肢を選ばなかった理由

- **tRPC**: Hono にそろえる
- **Neon(Postgres)/ Supabase**: 外部サービスが 1 つ増える
- **Kysely / Prisma**: Drizzle を選んだ

## 6. 棄却要件

- **Postgres との互換性**: SQLite(D1)で足りる規模と判断した
