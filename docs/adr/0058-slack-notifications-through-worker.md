# 0058. Slack への通知を Worker から送り、OpenTelemetry のトレースに残す

- 決めた人: taiki

## 1. 背景、前提

デプロイの結果、マイグレーション、Developer Docs のデプロイは、Slack(`#tg-c0mpiled-dev-notifications`)に通知している(ADR 0041、0048)。送っているのは GitHub Actions の `deploy.yml` で、3 つのステップがそれぞれ Incoming Webhook に `curl` で直接送る。

Worker のトレースは、Workers に組み込みの OpenTelemetry で取っている(ADR 0055)。Worker から外に出る `fetch` は、スパンとして自動で残る。ところが Slack への通知は Worker を通らないので、送ったか、どれだけかかったか、Slack が何を返したかが、Cloudflare の画面(Observability)に出ない。

## 2. 要件

- Slack への通知が、ほかのリクエストと同じ場所(Cloudflare の Observability)でトレースとして見られる
- 通知の失敗で、デプロイやマイグレーションを止めない(今と同じ)
- Worker が壊れているときや、まだ新しいコードがデプロイされていないときも、失敗の通知は届く
- 通知を、知らない人が送れない
- 秘密の値(Webhook の URL、トークン)を、リポジトリやコマンドの引数に平文で書かない

## 3. 決定事項

### 流れ

```
GitHub Actions(deploy.yml)
   │ scripts/notify-slack.sh <payload.json>
   ├─① POST /api/notifications/slack(Authorization: Bearer <NOTIFICATIONS_TOKEN>)
   │     Worker が SLACK_WEBHOOK_URL に転送する → トレースと fetch のスパンが残る
   └─② ① が使えないか失敗したときだけ、今までどおり Incoming Webhook に直接送る
```

### Worker

- `POST /api/notifications/slack` を足す。本文は Slack の Incoming Webhook と同じ `{ "text": "..." }`(1〜40,000 文字。Slack が 1 件のメッセージに許す長さ)
- `Authorization: Bearer <トークン>` が Worker の secret `NOTIFICATIONS_TOKEN` と一致しないと 401 を返す。比べるのは SHA-256 のハッシュ同士にする
- 送り先の URL は Worker の secret `SLACK_WEBHOOK_URL` に置く。`NOTIFICATIONS_TOKEN` か `SLACK_WEBHOOK_URL` がなければ 503 を返す
- Slack が 2xx 以外を返したら 502 を返す。送れたら 202 を返す
- 本文の中身はログに出さない。トレースに残るのは、リクエストと Slack への `fetch` のスパンだけ

### GitHub Actions

- 3 つの通知のステップは、`scripts/notify-slack.sh` を呼ぶだけにする。送り方を 1 か所にまとめる
- スクリプトは、まず Worker に送る。リポジトリの secret `NOTIFICATIONS_TOKEN` がない、または Worker が 2xx 以外を返したときは、警告を出して Incoming Webhook に直接送る
- 直接送る経路は残す。Worker が壊れたときこそ、デプロイの失敗の通知が要るからである

### 人が行う準備

本番で Worker 経由にするには、次を登録する。登録するまでは、今までどおり直接送られる。

1. トークンを作る(例: `openssl rand -base64 32`)
2. `apps/web` で `bun run cf workers secrets update NOTIFICATIONS_TOKEN` と `bun run cf workers secrets update SLACK_WEBHOOK_URL` を実行し、値を入力する
3. GitHub のリポジトリの secret `NOTIFICATIONS_TOKEN` に、同じトークンを登録する

## 4. 決定の理由

- Worker から送れば、ADR 0055 のトレースに追加の設定なしで残る。外部の送り先やコードの計装は要らない
- 本文の形を Incoming Webhook と同じにしたので、Actions の側は送り先を変えるだけで済む
- 直接送る経路を残すことで、「Worker が動かないと失敗に気づけない」状態を作らない
- 受け入れたトレードオフ: Webhook の URL を、GitHub と Worker の 2 か所に置く。片方を変えたら、もう片方も変える必要がある

## 5. 他の選択肢を選ばなかった理由

- **GitHub Actions のジョブを OTLP で外部に送る**: 送り先のアカウントと API キーが要り、ADR 0055 で選ばなかった外部の送り先を足すことになる
- **Worker 経由だけにして、直接送る経路を消す**: Worker が壊れたときや、このエンドポイントを持つコードが初めてデプロイされる前(マイグレーションの通知はデプロイより先に送る)に、通知が届かなくなる
- **Slack の Bot トークンで `chat.postMessage` を使う**: Slack App の権限の設定が増える。今の用途は 1 つのチャンネルへの投稿だけで、Incoming Webhook で足りる

## 6. 棄却要件

- **通知の本文をトレースやログで見られる**: 本文にはコミットや PR のタイトルが入る。中身は Slack で見ればよく、トレースには送ったという事実と結果だけを残す
