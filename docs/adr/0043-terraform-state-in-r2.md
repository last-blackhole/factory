# 0043. Terraform の state を R2 に置き、認証情報は実行のたびに渡す

- 決めた人: taiki

## 1. 背景、前提

`infra/github` と `infra/cloudflare` の state は、`terraform apply` を実行した人の手元(`terraform.tfstate`、git 管理外)に置く決まりだった。まだ誰も apply していない。

2 人で作業するので、手元の state では、相手が作ったリソースを知らずに上書きするおそれがある。ワークツリーで apply すると、ワークツリーを消したときに state も消える。

Terraform を動かすには、state の置き場所の認証情報と、プロバイダの認証情報(Cloudflare の API トークン、GitHub のトークン)が要る。

## 2. 要件

- 2 人が同じ state を読み書きでき、同時に apply しても壊れない
- 秘密の値(API トークン、アクセスキーのシークレット)を、ファイル、シェルの履歴、リポジトリに平文で残さない
- 基盤を増やさない(ADR 0002)

## 3. 決定事項

- state は R2 のバケット `c0mpiled-kfc-terraform-state` に、Terraform の `s3` backend で置く。キーはモジュールごとに `<module>/terraform.tfstate`
- ロックは S3 互換のロックファイル(`use_lockfile`)で取る
- バケットは Terraform の外で一度だけ作る(state の置き場所を、その state では管理できない)
- Terraform は `scripts/terraform.sh <module> <args>` から実行する。このスクリプトが、実行のたびに認証情報を取り出し、その Terraform のプロセスにだけ渡す
  - state: cf のログインで、R2 の一時認証情報(1 時間、そのモジュールのプレフィックスだけ)を発行する
  - Cloudflare のプロバイダ: macOS のキーチェーンから API トークンを読む
  - GitHub のプロバイダ: `gh auth token`
- `.tf` ファイルには、認証情報もエンドポイント(アカウント ID を含む)も書かない
- 秘密ではない値(アカウント ID、R2 の親トークンのアクセスキー ID)は、各自の `mise.local.toml`(git 管理外)の環境変数に置く

## 4. 決定の理由

- R2 は Cloudflare の中にあり、新しいサービスを足さずに済む
- 一時認証情報は、親になる R2 トークンのアクセスキー ID だけで発行できる。親トークンのシークレットは、作ったときに捨ててよい。手元に長く残る R2 の秘密がない
- 一時認証情報はモジュールのプレフィックスに絞られ、1 時間で切れる。漏れても被害が小さい
- キーチェーンなら、トークンはディスクに暗号化されて置かれ、シェルの履歴にも残らない
- 受け入れたトレードオフ:
  - R2 にはオブジェクトのバージョン管理がない。state を壊したら、バケットから前の版には戻せない
  - キーチェーンは macOS だけ。ほかの OS では、各自のシークレット管理から `CLOUDFLARE_API_TOKEN` を渡す
  - `use_lockfile` が R2 で動くことは、Cloudflare の資料には書かれていない。ロックを持っている間の別の plan が `412 PreconditionFailed` で止まることを確かめた
  - `terraform` を直接実行すると、認証情報がなく失敗する

## 5. 他の選択肢を選ばなかった理由

- **手元の state のまま**: 2 人で共有できず、消えやすい
- **HCP Terraform(Terraform Cloud)**: サービスとアカウントが 1 つ増える
- **R2 の長期のアクセスキーを環境変数や `.env` に置く**: シークレットが平文でファイルや履歴に残る
- **state を git にコミットする**: state には平文の値が入りうる。ロックもない

## 6. 棄却要件

- **CI からの plan と apply**: いまは人間が手元で plan を確認してから apply する。CI からの実行は、必要になったら決める
