# 0054. 決定の画面から Claude Code の routine を起動し、PR の URL を report_result で受け取る

- 決めた人: taiki

## 1. 背景、前提

ADR 0038 は、factory を持ち込みにし、決定を「コピー」ボタンと MCP の `get_decision` で渡すと決めた。Decision room のボタンからそのまま factory を動かすことは、棄却要件にしていた。Web 上の Last Blackhole から coding agent を呼ぶには、クラウドに実行環境を立てるか、使う人の端末に常駐するプログラムが要り、factory をホストする形に戻るからである。

この前提が変わった。Claude Code の routine は、HTTP の API から起動できる。

- `POST https://api.anthropic.com/v1/claude_code/routines/{routine_id}/fire` に、routine ごとのトークン(`Authorization: Bearer`)と `anthropic-version` を付けて送る
- 本文の `text`(最大 65,536 文字)が、その回の入力として渡る。セッションの中では `<routine-fire-payload>` の中身として、信頼しないデータとして扱われる
- 応答は、セッションが作られた時点で返り、`claude_code_session_id` と `claude_code_session_url` を含む。完了は待たない
- routine はクラウドの環境で動き、つないだリポジトリを毎回 clone し、ブランチに push できる
- 実行は routine のトークンを作った人のアカウントで行われ、その人のサブスクリプションの使用量に数えられる
- 制限: routine ごとに 1 時間 30 回、アカウントごとに API からの起動が 1 時間 100 回。冪等キーはなく、送り直すとセッションが重複する
- API は experimental である。完了の通知や、実行の出力(PR の URL など)を読む API はない
- セッションの中では、`gh pr create` など GraphQL を使う `gh` のコマンドは拒否される。REST(`gh api repos/{owner}/{repo}/pulls`)は使える

実行環境は Anthropic が持ち、動くのは使う人自身の Claude Code である。Last Blackhole はセッションを起動するだけで、factory をホストしない。

ADR 0053 は、PR の作成から本番への反映までを、手元のマシンを使わずに通すと決めた。その最初の工程(実装のセッションを始める)を、人が手で行わずに済ませたい。

この ADR は、ADR 0038 の次を置き換える。

- 棄却要件「Decision room のボタンから、そのまま factory を動かす」
- 選ばなかった選択肢「Last Blackhole の側から coding agent を呼び出す」のうち、クラウドの実行環境が要るという理由。routine を使えば、自分たちで実行環境を立てずに済む

## 2. 要件

- 合意した決定の画面から、ボタン 1 つで factory のセッションを始められる
- 起動したセッションと、そこから出た PR の URL が、決定の画面に出る
- Last Blackhole は factory をホストしない。コードは Last Blackhole の側に来ない(ADR 0038)
- セッションに渡す決定の中身は、コピーや `get_decision` と同じになる(ADR 0038)
- 1 つの決定から、知らないうちにセッションが重複して起動しない
- 起動のトークンを、ブラウザやリポジトリに置かない

## 3. 決定事項

### 流れ

```
Decision room(合意した決定)
   │ 「factory を起動」ボタン
   ↓
Worker: POST /api/initiatives/{id}/runs(施策の、いまの決定)
   │ 実行中のセッションがなければ、routine の fire を呼ぶ(text = 決定の ID)
   │ 返ってきたセッションの ID と URL を D1 に記録し、画面に返す
   ↓
Claude Code の routine(クラウドセッション)
   │ <routine-fire-payload> の決定の ID で、MCP の get_decision を呼ぶ
   │ AGENTS.md に従って実装 → ブランチを push → REST で PR を作る(タイトルの末尾に決定の ID)
   │ MCP の report_result で、PR の URL を返す
   ↓
決定の画面: セッションの URL と、PR の URL を出す
```

### 起動

- 決定の画面に「factory を起動」ボタンを置く。押せるのは、合意した決定だけである
- ボタンは Worker の API(`POST /api/initiatives/{id}/runs`)を呼ぶ。起動するのは、その施策のいまの決定である。Worker が routine の fire を呼ぶ。ブラウザから直接は呼ばない
- fire の `text` には、決定の ID(例: `LB-42`)だけを入れる。決定の中身は、セッションが MCP の `get_decision` で取りに来る。渡す中身を、コピーや `get_decision` と同じにするため
- routine の保存済みのプロンプトは、短い固定の指示にする。`<routine-fire-payload>` の決定の ID で `get_decision` を呼ぶこと、`AGENTS.md` に従うこと、PR を REST で作ること、`report_result` を呼ぶこと
- routine の ID とトークンは、Worker の secrets に置く。登録は人が行う(MCP のキーと同じ。ADR 0050)

### 実行の記録

- 起動ごとに、決定に「実行」を 1 件記録する。持つのは、決定、セッションの ID と URL、起動した時刻だけである
- 状態は持たず、読むときに `report_result` の結果から決める。状態を書き換える処理がないので、古くならない
  - 実行中: 起動したが、そのあとの `report_result` がまだ来ていない
  - PR を出した / 途中でやめた: 起動のあとに来た `report_result` のうち、最新のものの結果
  - 応答なし: 起動から一定時間(はじめは 6 時間)たっても、`report_result` が来ない
- `report_result` の結果は、それより前に起動した実行のうち、最も新しいものに付ける。最初の起動より前の結果(人が手で返したものなど)は、どの実行にも付けない
- 同じ内容の `report_result` を 1 つにまとめる単位(ADR 0038)に、届いたときの最新の実行を加える。同じ実行の中での送り直しは 1 件にまとまり、あとの実行が同じ PR を返したときは、別の結果として記録する。まとめてしまうと、結果の時刻が前の実行のままになり、あとの実行が実行中のまま残るため
- 実行中の実行がある決定では、ボタンを押せなくする。API の側でも同じことを確かめ、fire を呼ばない。fire には冪等キーがないため
- fire が失敗したとき(429 など)は、実行を記録せず、画面にエラーを出す。自動で送り直さない

### PR の URL の受け取り

- PR の URL は、MCP の `report_result` の `pullRequests` で受け取る(ADR 0052)。新しい受け取り口は作らない
- 決定の画面は、実行と `report_result` の結果を並べて出す。実行中の間は、画面を一定の間隔で読み直す
- `report_result` が来なかったときは、セッションの URL から人が様子を見る。PR のタイトルの決定の ID から、あとで決定にたどれる(ADR 0038)

### セッションの中の準備

- routine には、このリポジトリと、クラウドの環境をつなぐ
- 環境の setup script で、mise install と bun install を行う(ADR 0053)
- MCP は、リポジトリの `.mcp.json` に Last Blackhole の MCP サーバー(`/api/mcp`)を書き、API キーは環境変数から読む。API キーは、クラウドの環境の環境変数に置く
- 環境のネットワークは、Last Blackhole の Worker のホストに届くように設定する

### 測り方

- 決定の画面でボタンを押してから、PR の URL が画面に出るまでの時間
- 起動した実行のうち、`report_result` まで戻ってきた割合

### 図

全体の流れ、実行の状態、部品のつながりの図は [docs/design/cloud-pr-lifecycle.md](../design/cloud-pr-lifecycle.md) にある。

## 4. 決定の理由

- routine を使えば、実行環境を自分たちで持たずに、画面から factory を始められる。ADR 0038 がボタンを棄却した理由(実行環境をホストすることになる)が、なくなった
- 動くのは使う人の Claude Code で、コードはその人の GitHub とクラウドセッションの中にとどまる。Last Blackhole が持つのは、起動のトークンと、決定の ID だけである
- 決定の中身を `text` に入れず、ID だけを渡して `get_decision` で取らせると、渡す中身が 1 つの経路にそろう。`text` は信頼しないデータとして扱われるので、指示を入れる場所としても向かない
- PR の URL を `report_result` で受け取れば、ADR 0052 の保存の形をそのまま使える。routine には完了を知らせる仕組みがないので、セッションの側から返してもらうほかない
- 受け入れたトレードオフ:
  - 実行は routine のトークンを作った 1 人のアカウントで行われ、その人のサブスクリプションの使用量を使う。今はチームの 1 人のアカウントで動かす
  - fire の API は experimental で、形や制限が変わることがある
  - PR の URL が画面に出るかは、セッションが `report_result` を呼ぶかに左右される。呼ばなかった実行は「応答なし」になる
  - アプリには認証がない(ADR 0011)。URL を知っていれば誰でもボタンを押せる。重複の禁止と routine の回数の制限で、使いすぎを抑える。チームの外に公開する前に、起動の API を Cloudflare Access の後ろに置く
  - 実行中かどうかを確かめてから fire を呼ぶまでの間に、2 回目の起動が入ると、セッションが 2 つできる。ボタンは押したあと押せなくなるので、起きるのは同時に 2 人が押したときに限られる
  - クラウドセッションが、リポジトリの `.mcp.json` の MCP サーバーを使えるか、`gh api` で PR を作れるかは、まだ確かめていない。最初の PR で確かめる

## 5. 他の選択肢を選ばなかった理由

- **GitHub Actions の claude-code-action を `workflow_dispatch` で起動する**: Last Blackhole に GitHub の書き込みの権限が要る(ADR 0038 は要らない形にした)。実行は API キーの課金になる
- **Claude Managed Agents のセッションを API で作る**: 実行環境とリポジトリのつなぎ方を、自分たちで組むことになる。使う人がいつも使う Claude Code の設定(`AGENTS.md`、スキル、フック)とずれる
- **決定のプロンプトを、まるごと `text` に入れる**: コピーや `get_decision` と別の経路になり、中身がずれうる。`text` は信頼しないデータとして扱われる
- **PR の URL を GitHub の Webhook で拾う**: Last Blackhole に GitHub との連携が要る。連携の形は、まだ決まっていない(ADR 0038)
- **セッションの出力を読み取って PR の URL を拾う**: routine の実行の出力を読む API がない

## 6. 棄却要件

- **Codex など、Claude Code 以外の agent を画面から起動する**: 今は routine の仕組みしかない。コピーと `get_decision` の経路は残るので、ほかの agent はそちらで使う
- **ワークスペースごとに、別の人のアカウントの routine を登録する**: 今は Worker の secrets に 1 つだけ置く。ワークスペースが増えたら、API キー(ADR 0050)と同じように、ワークスペースごとに持たせる
- **実行中のセッションを、画面から止める**: routine にその API がない。止めるときは、セッションの URL を開いて人が止める
- **実行の進み具合を、画面に逐次出す**: routine に通知の仕組みがない。画面に出すのは、起動と、`report_result` の結果だけにする
