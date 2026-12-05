# 0008. フロントエンドの構成(SPA)

- 決めた人: taiki

## 1. 背景、前提

プロダクトは Web の SPA を前提にする。コードの多くはエージェントが書き、模擬ユーザー(Playwright)が実際の画面を操作する。

## 2. 要件

- エージェントが書き慣れていて、生成されるコードの質が安定する
- 型で間違いを検出できる
- 機能を仮説単位で分離でき、消しやすい
- 1 週間で作り切れる

## 3. 決定事項

| 項目 | 決定 |
|---|---|
| UI フレームワーク | React |
| ビルド | Vite |
| ルーティング | TanStack Router |
| サーバー状態 | TanStack Query |
| クライアント状態 | Jotai |
| フォームとバリデーション | React Hook Form + Zod |

## 4. 決定の理由

- React は利用者と部品が多く、エージェントの生成精度が高い
- TanStack Router はルートとパラメータが型でつながる
- Zod のスキーマは API(ADR 0010)や仮説の定義(ADR 0014)と共有できる
- Jotai は状態を小さな単位で持てるので、機能ごとに足したり消したりしやすい

## 5. 他の選択肢を選ばなかった理由

- **Vue / Svelte / Solid**: React に比べて部品と情報が少なく、エージェントの生成精度が落ちやすい
- **React Router**: 型安全性で TanStack Router を選んだ
- **SWR**: TanStack Query にそろえる
- **Zustand、または React の標準機能だけ**: Jotai を選んだ
- **TanStack Form**: React Hook Form + Zod を選んだ

## 6. 棄却要件

- **SSR や SEO への対応**: SPA 前提なので扱わない
- **ネイティブアプリ**: Web だけにする
