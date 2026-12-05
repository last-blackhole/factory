# 0027. Demand Factory と Software Factory を「決定」でつなぐ

- 決めた人: taiki、taki

## 1. 背景、前提

これまでの ADR(0001〜0005)は、作る側の factory(Outcome Factory)を設計してきた。一方、LP はプロダクトを Last Blackhole と名づけ、「オントロジー駆動デマンドファクトリー × AI 駆動ソフトウェアファクトリー」と説明している。

LP の Field guide は、仕事を 6 つの順に並べている。

| # | 工程 | 内容 |
|---|---|---|
| 01 | Sense | 根拠を集め、施策に結びつける |
| 02 | Decide | 人が集まって決める |
| 03 | Simplify | 作る前に、製品への影響を比べる |
| 04 | Build | 決定と根拠をファクトリーに渡す |
| 05 | Trajectory | 出した変更と、切った枝を残す |
| 06 | Outcomes | 成果で測る |

このうち、これまでの ADR が扱っているのは 04 だけである。「何を作るか」を決める工程の置き場所を決める必要がある。

この ADR は全体の構成を決める。各工程の設計は ADR 0028〜0037 に分ける。factory を持ち込みにする判断は ADR 0038 に分ける。

## 2. 要件

- 根拠、決定、実装、結果を 1 本の線でたどれる
- 人が決め、ファクトリーが運ぶ(LP の原則 04)
- playbook、principle、Gate の考え方(ADR 0004)と、PR の境界での承認(ADR 0005)を引き継ぐ
- 実装でわかったことや使われ方が、次の判断に戻る

## 3. 決定事項

システムを 2 つに分け、その間を渡るものを「決定」に絞る。

```mermaid
flowchart TB
  sources["声の入力元<br/>実際につなぐ先は PR #21 で検討中"]
  people["判断する人"]

  subgraph demand["Demand Factory(Last Blackhole がホストする)"]
    observers["観測エージェント(0029)<br/>Cron Triggers + Workflows"]
    api["API Worker<br/>RICE の計算(0030)、3 つの確認(0031)、<br/>影響の比較(0032)"]
    web["Web の画面<br/>Decision room(0031)、Trajectory(0035)、<br/>Outcomes(0036)、Model atlas(0037)"]
    mcp["MCP サーバー(0038)<br/>決定を渡し、結果を受け取る"]
  end

  subgraph software["Software Factory(持ち込み、0038)"]
    agent["coding agent<br/>Claude Code、Codex など"]
    playbook["playbook と principle(0004)<br/>対象のリポジトリに置く"]
  end

  subgraph platform["Demand Factory とプロダクトの基盤(Cloudflare、0002)"]
    d1[("D1<br/>オントロジー(0028)、根拠、決定、<br/>Trajectory、Key Result、行動イベント")]
    r2[("R2<br/>プロトタイプのスナップショット")]
    kv[("KV<br/>feature flag の状態(0012)<br/>最初は作らない")]
    gateway["AI Gateway<br/>観測エージェントの LLM 呼び出し"]
  end

  github["GitHub<br/>ブランチ、PR、CI の Gate(0034)"]
  product["公開したプロダクト"]

  sources --> observers
  observers -->|"Signal、Evidence"| api
  observers --> gateway
  people -->|"決める"| web
  web <--> api
  api <--> mcp
  api --> d1
  api --> r2

  mcp -->|"決定と根拠"| agent
  agent -->|"結果"| mcp
  playbook -.->|"読み込む"| agent
  agent -->|"ブランチ、PR"| github
  people -->|"PR のレビューとマージ"| github

  github -->|"人が承認してデプロイ(0033)"| product
  product -.->|"flag を読む(あとで足す)"| kv
  product -->|"行動イベント"| d1
  d1 -.->|"利用データとして Sense に戻る"| observers
```

- **Demand Factory** は Sense、Decide、Simplify、Trajectory、Outcomes を受け持つ。Last Blackhole がホストする
- **Software Factory** は Build を受け持つ。使う人の coding agent が、MCP サーバーと playbook を読み込んで factory になる(ADR 0038)。Last Blackhole はホストしない
- Demand Factory から Software Factory へ渡すのは、合意した決定とその根拠だけ。1 つの決定を 1 つのプロンプトにまとめて渡す(ADR 0038)
- Software Factory から Demand Factory へ返すのは結果だけ(PR、検証の証拠、計測値、使った費用、やめた場合はその理由)
- 受け渡しは、Decision room からのプロンプトのコピーと、MCP サーバーだけで行う。Software Factory は Demand Factory の DB に触れない
- Demand Factory は Cloudflare に載せる(ADR 0002、0010)
- Outcomes でわかったことは、根拠として Sense に戻す
- feature flag の状態を置く KV(ADR 0012)は、最初は作らない。Issue #23 に積んである

用語は次のように対応させる。

| LP の言葉 | これまでの ADR の言葉 |
|---|---|
| 施策 | 合意して「作らない」以外の結論になった施策が、仮説(ADR 0014)になる |
| Trajectory | Ledger |
| Objective、Key Result | outcome ツリーの上の層 |
| 「作らない」の決定 | Gate A |

## 4. 決定の理由

- 受け渡しを決定に絞ると、「人が決める場所」と「ファクトリーが運ぶ場所」の境界がはっきりする
- 境界が契約(MCP)になるので、Software Factory の中身を問わない。自分たちの coding agent も、ほかの人の coding agent も同じ扱いになる
- playbook と principle をリポジトリに置くという考え方(ADR 0004)は、そのまま使える
- 受け入れたトレードオフ: 2 つの系の間でデータの形をそろえる手間がかかる。オントロジーを共有して抑える

## 5. 他の選択肢を選ばなかった理由

- **1 つの factory にまとめ、需要の発見も playbook として足す**: 判断と実行が同じエージェントに混ざり、人が決める境界があいまいになる
- **Demand Factory だけを作り、結果を受け取らない**: 結果が戻ってこないので、線が途中で切れる

## 6. 棄却要件

- **Software Factory も自分たちでホストする**: ADR 0038 のとおり、今回は持ち込みにする
