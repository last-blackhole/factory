---
name: pr-screenshots
description: PR に画面の before / after のスクリーンショットを載せる。before と after を同じ条件で撮り、assets/e2e-screenshots ブランチに push して、PR の本文に並べる。「スクショを載せて」「before after を PR に」「画面の変更を PR で見せたい」と言われたとき、または画面の見た目を変える PR を出すときに使う。
---

# PR にスクリーンショットを載せる

画像を push することと PR の本文を書き換えることは、外に出る操作にあたる。人間に頼まれてから行う(`AGENTS.md`)。

## 1. 撮る

before と after は、それぞれ一時的な作業ツリーで撮る。開発中の作業ツリーは書き換えない。未コミットの変更を失わず、ファイルの追加や複数ファイルの変更も正しく比べられる。

1. PR に載せたい変更をコミットする。after は `HEAD` を撮るので、未コミットの変更は写らない
2. リポジトリの外に、作業ツリーを 2 つ作る

   ```bash
   shots="$(mktemp -d)"
   git fetch origin main
   git worktree add --detach "${shots}/before" "$(git merge-base origin/main HEAD)"
   git worktree add --detach "${shots}/after" HEAD
   ```

3. それぞれで `mise trust mise.toml` と `mise exec -- bun install` を実行し、開発サーバーを別々のポートで動かす

   ```bash
   cd "${shots}/before/apps/web" && mise exec -- bun run migrate:local && mise exec -- ./cf-node.sh dev -- --port 5291 --strictPort
   cd "${shots}/after/apps/web" && mise exec -- bun run migrate:local && mise exec -- ./cf-node.sh dev -- --port 5292 --strictPort
   ```

   Claude Code では、この 2 つを `.claude/launch.json` に足して `preview_start` で動かす

4. 同じ画面幅で、before と after を撮る
5. サーバーを止めて、作業ツリーを消す

   ```bash
   git worktree remove --force "${shots}/before"
   git worktree remove --force "${shots}/after"
   ```

- 一瞬で消える状態(読み込み中、エラー)は、撮る間だけ条件を固定する。例: `{isPending && ...}` を `{(isPending || true) && ...}` にする。この編集は一時的な作業ツリーの中だけで行い、before と after の両方に同じ固定を入れる
- 固定したせいで、本来は同時に出ない要素が出ていないかを、撮った画像で確かめる
- ファイル名は `before.jpg`、`after.jpg` のようにする。画面幅を変えて撮るなら `after-390.jpg` のように幅を付ける
- 動きが要点の変更は、静止画では伝わらない。本文に、動くことを書く

## 2. push する

```bash
scripts/pr-screenshots.sh <name> before.jpg after.jpg
```

- `<name>` は PR の内容を表す短い名前(小文字、数字、ハイフン)。画像は `e2e-screenshots/<name>/` に入る
- 画像ごとに、コミットを固定した URL が 1 行ずつ出る
- 同じ画像でもう一度実行しても、コミットは増えない。同じ URL が出る
- `--dry-run` を付けると、引数を確かめて、追加される予定のパスだけを出す。URL は出ない。URL が使えるのは push のあとだけ

## 3. PR の本文に載せる

`## What` のあとに、次の節を足す。

```markdown
## Before / After

<何の画面の、どの状態か。撮るために固定したことがあれば、それも書く>

| Before | After |
|---|---|
| <img src="<before の URL>" width="400" alt="Before: <見えているもの>"> | <img src="<after の URL>" width="400" alt="After: <見えているもの>"> |
```

本文の更新には `gh api` を使う。`gh pr edit` は、Projects (classic) の廃止のエラーで失敗する。

```bash
gh pr view <番号> --json body -q .body > body.md
# body.md に節を足す
gh api -X PATCH "repos/{owner}/{repo}/pulls/<番号>" -F body=@body.md -q .html_url
```

`body.md` は、リポジトリの外(一時ディレクトリ)に置く。

## 報告に書くこと

- 撮るために固定した条件と、一時的な作業ツリーを消したこと
- リポジトリは private なので、画像が見えるのは、リポジトリを見られる人だけであること
- GitHub の画面で画像が表示されるのを確かめたかどうか
