# 0045. infra/cloudflare の plan と apply を GitHub Actions で行う

- 決めた人: taiki

## 1. 背景、前提

ADR 0043 では、Terraform は人間が手元で `scripts/terraform.sh` から実行し、CI からの実行は「必要になったら決める」とした。

`infra/cloudflare` はまだ一度も apply されていない。そのため、PR ごとのプレビューが使う D1 `c0mpiled-kfc-preview` がなく、すべての PR の `preview` チェックが落ちている。

手元で実行するには、各自のキーチェーンに Cloudflare の API トークンを入れる必要がある。一方で、同じ権限のトークンはリポジトリの secret `CLOUDFLARE_API_TOKEN` にすでにあり、`preview` と `deploy` が使っている。

## 2. 要件

- apply の前に、人間が plan を見て承認する(AGENTS.md)
- 秘密の値を、ファイル、シェルの履歴、リポジトリに平文で残さない(ADR 0043)
- 同時に 2 つの apply が走らない
- 本番の D1 を壊さない

## 3. 決定事項

- `.github/workflows/terraform.yml` が `infra/cloudflare` を扱う
  - PR(`infra/cloudflare/`、`scripts/terraform.sh`、このワークフローを変えたとき): `plan` を実行し、ジョブのサマリーに出す
  - main への push(同じパス)と手動実行: `plan` を実行し、その plan を `apply` する
- **PR のマージを、plan への人間の承認とする。** レビューする人は、PR の Terraform のジョブのサマリーで plan を見てからマージする
- 認証情報は、手元と同じく `scripts/terraform.sh` が渡す。CI ではキーチェーンの代わりに secret の `CLOUDFLARE_API_TOKEN` を使い、state の一時認証情報もこのトークンで cf CLI から発行する
- `R2_PARENT_ACCESS_KEY_ID` は秘密ではないので、リポジトリの変数(`vars`)に置く
- 実行は 1 本ずつ(`concurrency`)。途中で取り消さない
- `infra/github` は対象にしない。リポジトリの管理者のトークンが要り、それを secret に置きたくない。これまでどおり手元で実行する
- 手元での実行(ADR 0043)も残す。main と違う変更を手元で apply すると、次の CI の apply で戻る

## 4. 決定の理由

- すでにある secret を使えるので、各自がトークンを作ってキーチェーンに入れなくてよい
- plan が PR に出るので、レビューと同じ場所で確認できる
- プライベートリポジトリの Free プランでは、Environment の承認者(required reviewers)が使えない。マージを承認とするのが、足すものがいちばん少ない
- 本番の D1 には `prevent_destroy` があり、plan に削除が出ても apply が止まる
- 受け入れたトレードオフ:
  - 承認した plan と、マージ後に作り直す plan が同じとは限らない。間に main が変わったときや、手元で apply したときにずれる。ずれは apply のジョブのログに出る
  - secret のトークンには、D1 の編集に加えて、state のバケットの一時認証情報を発行できる R2 の権限が要る

## 5. 他の選択肢を選ばなかった理由

- **各自のキーチェーンにトークンを入れて手元で apply する(ADR 0043 のまま)**: 人ごとにトークンが要る。apply した人の手元の main と、リポジトリの main がずれうる
- **PR の plan ファイルを保存して、マージ後にそれを apply する**: 別のワークフローの成果物を受け渡す仕組みが要る。PR の後に main が変わると、古い plan は apply できない
- **Environment の承認者で apply を止める**: このリポジトリの GitHub のプランでは使えない
- **R2 の長期のアクセスキーを secret に置く**: 一時認証情報で足りる。長く有効な秘密を増やさない

## 6. 棄却要件

- **`infra/github` の CI からの実行**: 管理者のトークンを secret に置くことになる。変更が少ないので手元で足りる
