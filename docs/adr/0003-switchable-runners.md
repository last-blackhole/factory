# 0003. runner(頭脳)を切り替え可能にする

- 決めた人: taiki

## 1. 背景、前提

ハッカソンなので、特定のベンダーや課金方法に固定したくない。Claude Managed Agents(API キー課金)に加えて、Claude Code と Codex からも factory を動かせるようにしたい。

## 2. 要件

- runner を実行ごとに切り替えられる
- Controller と Workflow は runner の違いを知らなくてよい
- どの runner でも同じ規範と同じ Gate で動く
- 認証情報を安全に扱える

## 3. 決定事項

- runner は `claude-code` / `codex` / `managed`(Claude Managed Agents)の 3 種類
- すべての runner は共通のインターフェース(`start` / `stream` / `interrupt` / `resume`)に従う
- 既定の認証は AI Gateway に登録した API キー(チームで共用)
- サブスクリプション(Claude Max、ChatGPT)の認証を使う場合は、本人だけが呼べる runner にする。利用規約の確認が前提
- runner に依存させないためのルール:
  - principle と playbook はリポジトリに置く(`AGENTS.md`、`principles/`)
  - Gate はリポジトリ内のスクリプトにし、runner の独自機能に頼らない

## 4. 決定の理由

- 頭脳だけを差し替え、手(ADR 0002)と規範を共通にすれば、切り替えのコストが小さい
- サブスクリプションは個人利用が前提のプランなので、共有の bot に組み込まず、本人専用として分ける
- 受け入れたトレードオフ: runner ごとの便利な独自機能(Managed Agents の Outcomes など)を中核には使えない

## 5. 他の選択肢を選ばなかった理由

- **Claude Managed Agents に固定する**: 課金方法とベンダーが固定される
- **Gate を runner の独自機能で実装する**: ほかの runner に同じ機能がなく、切り替えられなくなる

## 6. 棄却要件

- **サブスクリプションの認証をチーム全員で共用する**: 規約上のリスクがあり、認証情報がサンドボックスに入る
- **ツール単位の承認を runner 間で共通化する**: 仕組みが runner ごとに違うため。承認は PR の境界で行う(ADR 0005)
