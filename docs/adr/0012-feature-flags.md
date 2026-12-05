# 0012. feature flag は自作する

- 決めた人: taiki

## 1. 背景、前提

Outcome Factory では 1 仮説 = 1 feature flag にする。期待した行動が出なかった機能は消す(Gate B)ので、消すコストが低くなければ Gate B が機能しない。

## 2. 要件

- factory が API から flag を ON / OFF できる
- Gate B で却下されたら flag を OFF にし、続けてコード削除の PR を出せる
- 行動イベント(ADR 0013)に flag の状態を付けられる
- 外部サービスへの依存を増やさない

## 3. 決定事項

- feature flag は自作する
- flag の定義はリポジトリのファイル、ON / OFF の状態は Cloudflare KV に置く
- アプリは小さな SDK で flag を読む

## 4. 決定の理由

- 必要なのは ON / OFF だけで、作るものが小さい
- factory からの操作(OFF にして削除 PR を出す)を自由に設計できる
- Cloudflare の中で完結する(ADR 0002)

## 5. 他の選択肢を選ばなかった理由

- **OpenFeature + 自作 provider**: 差し替えやすいが、覚えるものが 1 つ増える
- **PostHog の flag**: 外部 SaaS への依存と API キーの管理が増える
- **GrowthBook**: 機能が豊富で、1 週間で使うには多すぎる

## 6. 棄却要件

- **割合でのロールアウト、ユーザー属性でのターゲティング、A/B の配信**: 今回は ON / OFF だけで足りる
