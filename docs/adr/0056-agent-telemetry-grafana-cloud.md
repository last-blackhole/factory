# 0056. factory の実行(Claude Code の routine)のテレメトリーを、OTel で Grafana Cloud に送る

- 決めた人: taiki

## 1. 背景、前提

- 決定の画面から、Claude Code の routine を起動して factory を動かす([0054](0054-launch-factory-session-from-decision.md))。起動した実行は、セッションの ID と URL を D1 に記録する
- 予算の上限は決定に載せて渡す([0033](0033-autonomy-levels-and-budget.md))。しかし、1 回の実行に実際にいくらかかり、どれだけ時間がかかったかは、今は見られない。上限が妥当かを決める材料がない
- Claude Code は、OpenTelemetry で metrics とイベント(logs)を送れる。設定は環境変数だけで、コードの変更は要らない
  - metrics: `claude_code.cost.usage`(USD)、`token.usage`、`session.count`、`lines_of_code.count`、`commit.count`、`pull_request.count`、`active_time.total` など
  - イベント: `api_request`、`api_error`、`tool_result`、`tool_decision` など
  - クラウドセッションのテレメトリーには `ccr.session.id` が付く
- routine は、クラウドの環境の環境変数とネットワークの設定で動く。環境変数には秘密を示す印がなく、その環境を使う人なら誰でも値を読める。テレメトリーの送信は、環境のネットワークの制限を受ける
- Worker のトレースは Cloudflare の画面で見る([0055](0055-workers-opentelemetry.md))。Cloudflare には、外から送られた OTLP を受け取る口がないので、エージェントの送り先には使えない

## 2. 要件

- factory の実行ごとに、費用(USD)、トークン、かかった時間、出したコミットと PR の数を見られる
- 実行を、決定にたどれる
- アプリと routine のプロンプトを変えない
- プロンプト、応答、ツールの中身(使う人のコード)は送らない
- 費用をかけない

## 3. 決定事項

- 送り先は **Grafana Cloud**(無料枠)にする。metrics は Mimir、イベントは Loki に入り、Grafana で見る
- routine が使うクラウドの環境の **Environment variables** に、次を置く

  ```
  CLAUDE_CODE_ENABLE_TELEMETRY=1
  OTEL_METRICS_EXPORTER=otlp
  OTEL_LOGS_EXPORTER=otlp
  OTEL_EXPORTER_OTLP_PROTOCOL=http/protobuf
  OTEL_EXPORTER_OTLP_ENDPOINT=https://otlp-gateway-prod-<region>.grafana.net/otlp
  OTEL_EXPORTER_OTLP_HEADERS=Authorization=Basic%20<base64(インスタンス ID:トークン)>
  OTEL_RESOURCE_ATTRIBUTES=service.name=factory
  ```

- 環境の **Network access** を Limited のままにし、**Allowed domains** に `otlp-gateway-prod-<region>.grafana.net` を足す
- トークンは、Grafana Cloud の Access Policy で、`metrics:write` と `logs:write` だけを持たせたものを作る。読む権限は持たせない。環境変数は、その環境を使える人に読めてしまうので、漏れても書き込みしかできないようにする
- プロンプト、応答、ツールの中身を送る設定(`OTEL_LOG_USER_PROMPTS`、`OTEL_LOG_ASSISTANT_RESPONSES`、`OTEL_LOG_TOOL_DETAILS`、`OTEL_LOG_TOOL_CONTENT`、`OTEL_LOG_RAW_API_BODIES`)は使わない。どれも既定で切れている
- トレース(ベータ)は入れない。metrics とイベントで、費用と時間は出せる
- 実行と決定は、テレメトリーの `ccr.session.id` と、D1 の実行の記録のセッション ID で突き合わせる。両者が同じ値かは、最初の実行で確かめる。違えば、突き合わせの方法を別の PR で決める
- Grafana Cloud のスタックとトークンの作成、クラウドの環境への登録は、人が行う。値はリポジトリに置かない

### 測り方

- 起動した実行のうち、Grafana で費用と時間が見られる割合(目標は全件)
- 実行 1 回あたりの費用の分布から、[0033](0033-autonomy-levels-and-budget.md) の「実験 1 回の上限」を見直せるようになったか

## 4. 決定の理由

- 環境変数だけで入り、アプリにも routine のプロンプトにも手を入れない。止めるときは、環境変数を消せばよい
- Grafana Cloud は OTLP をそのまま受け取り、metrics とイベントの両方を、無料枠のまま 1 か所で見られる
- 受け入れたトレードオフ:
  - トークンが、クラウドの環境の環境変数に平文で置かれる。書き込みだけの権限に絞り、漏れたら Grafana Cloud で失効させる
  - 送り先が、Cloudflare(Worker)と Grafana Cloud(エージェント)の 2 つに分かれる

## 5. 他の選択肢を選ばなかった理由

- **Honeycomb**: トレースは見やすいが、Claude Code が主に出すのは metrics とイベントで、metrics を見るなら Grafana のほうが向く
- **OTLP を受け取る Worker を自分たちで作り、D1 に保存する**: 費用と時間を決定の画面に直接出せるが、OTLP の受け口、保存、集計を作ることになる。まず Grafana で数字を見て、画面に要るとわかってから考える
- **サーバー管理の設定(managed settings)でトークンを渡す**: 環境を使う人からトークンを隠せるが、組織の管理者の権限が要る。今は routine を 1 人のアカウントの環境で動かしている([0054](0054-launch-factory-session-from-decision.md))
- **Network secrets でトークンを渡す**: Claude Code のテレメトリーの送信には、network secrets が付かない

## 6. 棄却要件

- **手元の Claude Code(開発者の CLI)のテレメトリー**: 対象は factory の実行だけにする。リポジトリの `.claude/settings.json` には書かない。書くと、全員の手元から送られる
- **費用と時間を、決定の画面に出す**: 今回は Grafana で見るだけにする
- **プロンプトやツールの中身での分析**: 使う人のコードが外に出るので、送らない
