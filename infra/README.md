# infra

Terraform で管理するインフラ。モジュールごとの中身は各ディレクトリの README を見る。

| モジュール | 中身 |
|---|---|
| [github](github/README.md) | GitHub のリポジトリ設定 |
| [cloudflare](cloudflare/README.md) | Cloudflare の D1 |

## 実行のしかた

`infra/cloudflare` は、GitHub Actions が PR で plan、main へのマージで apply する(ADR 0045)。手元での実行は、`infra/github` と、`infra/cloudflare` を試すときに使う。

リポジトリのルートで、`scripts/terraform.sh` から実行する。`terraform` を直接実行すると、認証情報がなく失敗する。

```bash
scripts/terraform.sh cloudflare init
scripts/terraform.sh cloudflare plan
scripts/terraform.sh cloudflare apply
```

- state は R2 のバケット `c0mpiled-kfc-terraform-state` に、モジュールごとに置く(ADR 0043)。2 人で同じ state を使い、ロックで同時の apply を防ぐ
- 変更は必ず `plan` を確認してから `apply` する

## 秘密の値の扱い

秘密の値(API トークン、アクセスキーのシークレット)は、ファイル、シェルの履歴、コマンドの引数に平文で残さない。`scripts/terraform.sh` が実行のたびに取り出し、その Terraform のプロセスにだけ渡す。

| 何のため | どこから |
|---|---|
| state(R2) | cf のログインで発行する一時認証情報。1 時間で切れ、そのモジュールのプレフィックスだけに使える |
| Cloudflare のプロバイダ | macOS のキーチェーン |
| GitHub のプロバイダ | `gh auth token` |

## 準備(1 人 1 回)

### 1. ツールと cf のログイン

```bash
mise install
bun install
cd apps/web && bun run cf auth login && cd ../..
```

### 2. Cloudflare の API トークンをキーチェーンに入れる

Cloudflare のダッシュボードで、`Account > D1 > Edit` の権限を持つ API トークンを作る。

```bash
security add-generic-password -s c0mpiled-kfc/cloudflare-api-token -a "$USER" -w
```

- `-w` を最後に置き、値を書かない。パスワードの入力を求められるので、そこにトークンを貼る。こうすると、トークンがシェルの履歴に残らない
- macOS 以外では、各自のシークレット管理から `CLOUDFLARE_API_TOKEN` を渡す(例: `CLOUDFLARE_API_TOKEN="$(op read ...)" scripts/terraform.sh ...`)

### 3. 環境変数を `mise.local.toml` に書く

リポジトリのルートに `mise.local.toml` を作る(git 管理外)。どちらも秘密ではない。

```toml
[env]
CLOUDFLARE_ACCOUNT_ID = "<アカウント ID>"
R2_PARENT_ACCESS_KEY_ID = "<state 用の R2 API トークンのアクセスキー ID>"
```

`R2_PARENT_ACCESS_KEY_ID` は、state の一時認証情報の発行元になる R2 API トークンのアクセスキー ID。トークンはチームで 1 つあればよく、作り方は次のとおり。

## チームで 1 回だけ

### GitHub Actions の設定

`.github/workflows/terraform.yml` が使う。

- secret `CLOUDFLARE_API_TOKEN`: `Account > D1 > Edit` と、state のバケットの一時認証情報を発行できる R2 の権限(`Workers R2 Storage > Edit`)を持つトークン
- secret `CLOUDFLARE_ACCOUNT_ID`
- 変数 `R2_PARENT_ACCESS_KEY_ID`(秘密ではない): `gh variable set R2_PARENT_ACCESS_KEY_ID`

### state のバケット

`c0mpiled-kfc-terraform-state` を作る(作成済み)。state の置き場所はその state では管理できないので、Terraform の外で作る。

```bash
cd apps/web && bun run cf r2 buckets create --name c0mpiled-kfc-terraform-state
```

### state 用の R2 API トークン(一時認証情報の発行元)

Cloudflare のダッシュボードの「R2 > Manage API tokens」で作る。

- 権限: Object Read & Write
- 対象: バケット `c0mpiled-kfc-terraform-state` だけ
- 作成後に表示される **Access Key ID だけ** をメンバーに共有する。Secret Access Key はどこにも保存せずに画面を閉じてよい(一時認証情報の発行には要らない)
