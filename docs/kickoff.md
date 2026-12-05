# Kickoff アジェンダ (2026-11-30)

c0mpiled-15: SanFransokyo #3(2026-12-05)に向けたすり合わせ。

## 0. 先に確認したいこと

- [ ] **事前開発の可否**:当日の build session(14:30〜19:45)中に作ったものだけが評価対象か?
  - 想定:factory(ツール・パイプライン)は事前に準備 OK、プロダクト本体は当日 factory で作る
  - 主催者への確認担当:___
- [ ] **どの YC RFS(Winter 2027)課題に取り組むか**
- [ ] **土曜はイベント当日**:12:00〜14:00 は受付・チームビルディング、提出は 19:45

## 1. タスク管理

- GitHub Issues + Projects ボード 1つで OK?

## 2. docs 管理

- まずはこのリポジトリの `docs/` に Markdown で置く
- 外部へのデプロイは必要になったら検討

## 3. 理想の factory 像

- not slop factory → **outcome factory**
- 要件・仕様策定の時点で、期待する outcome を定義する
- outcome を検証可能な形(テスト・評価)に落とし、満たすまで factory が回す
- factory の構成要素(「potate pyramid」の定義をすり合わせる)
  - architecture
  - CI / CD
  - test
- outcome をどう測るか(デモで何を見せたら成功か)

## 4. 役割分担

| 領域 | 担当 |
|---|---|
| design | taki |
| PO | taki, taiki |
| factory | taiki |
| develop | taki, taiki |

- PO の最終判断者:___

## 5. スケジュール

| いつ | 目標 |
|---|---|
| 12/1(火)まで | factory の土台完成 |
| 12/4(金)まで | 使えるもの完成 + FB・改善 + プレゼン練習 |
| 12/5(土)当日 | build session、90秒デモ動画撮影、19:45 提出 |

※ 事前開発の可否次第で見直す

## 6. 提出物

- [ ] 90秒デモ動画(ストーリーを先に決めて逆算する)
- [ ] GitHub URL(このリポジトリ)

## 決定事項

(ミーティング後に記入 → GitHub Issues に起こす)
