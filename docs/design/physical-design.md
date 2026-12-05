# 物理設計: シグナルと Decision room のテーブル

- 状態: 案(未合意)
- 対象: D1(SQLite)。定義は `packages/db/src/schema.ts`(Drizzle)に書く

関連する文書は次の 2 つ。

- 構成: [system-architecture.md](system-architecture.md)
- 機能の設計: [signals-and-decision-room.md](signals-and-decision-room.md)

## 1. 方針

- テーブルを 5 つ足す。いまある `decisions` は変えない
- テーブルの名前は複数形のスネークケース、列の名前はスネークケースにする。TypeScript の側はキャメルケースにする(いまの `decisions` と同じ)。`evidence` は数えられない名詞なので、そのままにする
- ID は `text` にする。画面から足す行は UUID、見本データは読める固定の値(例: `instant-ai-answer`)を入れる
- 日時は、ミリ秒の `integer` で持つ(Drizzle の `timestamp_ms`。いまの `decided_at` と同じ)
- 日付だけの値(合意した日程、判定する日)は、`YYYY-MM-DD` の `text` で持つ。時刻と時間帯を持たせないためである
- 列挙の値は `text` で持ち、`CHECK` で値を絞る。見本データを SQL で直接入れるので、Zod を通らない行を DB で止める
- 外部キーを張る。D1 は外部キーを常に検査する
- 文字の列に、空文字と空白だけの値を入れさせない(`CHECK`)。`NOT NULL` だけでは、空文字が通るからである
- 人が読む文章の列は、日本語と英語の 2 つを持つ(`title_ja`、`title_en` のように、列の名前の末尾で分ける)。片方だけが NULL の行を、`CHECK` で止める。Gate は NULL を見て判定するので、言語によって Gate の結果が変わらないようにするためである
- 同じ事実を 2 か所に持たない。持つ場合は、どちらが正で、ずれをどこで防ぐかを書く(7 章)
- 計算で出せる値(RICE の点数、施策の点数、根拠の件数、Gate の結果)は保存しない
- 更新するのは `initiatives.status` だけである。ほかの行は、足したあとで書き換えない
- 行を消すのは、デモのやり直し(`POST /api/demo/reset`)だけである。`initiative_decisions` の行をすべて消す

## 2. ER 図

```mermaid
erDiagram
  signals ||--o{ evidence : "根拠になる"
  initiatives ||--o{ evidence : "根拠を持つ"
  initiatives ||--o{ initiative_candidates : "案を持つ"
  initiatives ||--o{ initiative_decisions : "決定を持つ"
  initiative_candidates |o--o{ initiative_decisions : "選ばれる"

  signals {
    text id PK
    text kind
    text quote_ja
    text quote_en
    text source_location
    text source_position
    integer fetched_at
  }
  evidence {
    text id PK
    text signal_id FK
    text initiative_id FK
    integer created_at
  }
  initiatives {
    text id PK
    text title_ja
    text title_en
    text problem_ja
    text problem_en
    text status
    text user_story_persona_ja
    text user_story_persona_en
    text user_story_job_ja
    text user_story_job_en
    text user_story_change_ja
    text user_story_change_en
    text objective_ja
    text objective_en
    text key_result_ja
    text key_result_en
    text measure_event
    text measure_threshold_ja
    text measure_threshold_en
    integer baseline_nav_entries
    integer baseline_concepts
    integer baseline_settings
    integer baseline_operations
    integer created_at
  }
  initiative_candidates {
    text id PK
    text initiative_id FK
    text approach
    text title_ja
    text title_en
    text summary_ja
    text summary_en
    integer reach
    real impact
    real confidence
    real effort
    integer nav_entries
    integer concepts
    integer settings
    integer operations
    text reuses_ja
    text reuses_en
  }
  initiative_decisions {
    integer number PK
    text initiative_id FK
    text candidate_id FK
    text conclusion
    text reason
    text scheduled_on
    text judged_on
    text decided_by
    integer decided_at
    text prompt
  }
```

## 3. テーブルの定義

### `signals`: 声

元の発言やデータの引用と、その出典(ADR 0029)。

| 列 | 型 | NULL | 説明 |
|---|---|---|---|
| `id` | text | 不可 | 主キー |
| `kind` | text | 不可 | 観測の種類。`deal`(商談)、`interview`(インタビュー)、`inquiry`(問い合わせ)、`usage`(利用データ)、`competitor`(競合の動き)、`survey`(アンケート) |
| `quote_ja`、`quote_en` | text | 不可 | 引用。日本語と英語 |
| `source_location` | text | 不可 | 元の場所(URL または ID) |
| `source_position` | text | 不可 | その中の位置(例: `#3`)。言語によらない書き方にする |
| `fetched_at` | integer | 不可 | 取得した日時 |

- 出典の 3 列と引用は、`NOT NULL` で、空文字も許さない。出典のないシグナルは保存できない
- 引用を 2 つの言語で持つのは、見本データだからである。本物の声には、元の言語が 1 つしかない。観測エージェントを作るときに、元の文と、その翻訳とを分けて持つ形に直す(9 章)
- 一意: `signals_source_unq (kind, source_location, source_position)`。同じ出典の声を 2 回入れない。観測エージェントが取り込み直しても、行が増えない
- 索引: `signals_fetched_at_idx (fetched_at)`。一覧を新しい順に出す

### `evidence`: 根拠

シグナルを施策に結びつけるリンク。

| 列 | 型 | NULL | 説明 |
|---|---|---|---|
| `id` | text | 不可 | 主キー |
| `signal_id` | text | 不可 | `signals.id` を参照 |
| `initiative_id` | text | 不可 | `initiatives.id` を参照 |
| `created_at` | integer | 不可 | 結びつけた日時 |

- 一意: `evidence_signal_initiative_unq (signal_id, initiative_id)`。同じ声を、同じ施策に 2 回結びつけない
- 索引: `evidence_initiative_id_idx (initiative_id)`。施策から根拠をたどる
- 1 つの声が、複数の施策の根拠になってよい

### `initiatives`: 施策

| 列 | 型 | NULL | 説明 |
|---|---|---|---|
| `id` | text | 不可 | 主キー。URL に出る |
| `title_ja`、`title_en` | text | 不可 | 名前(例: その場で AI の答え) |
| `problem_ja`、`problem_en` | text | 不可 | 解きたい困りごと |
| `status` | text | 不可 | `proposed`(提案)、`in_review`(レビュー中)、`agreed`(合意)、`re_review`(再レビュー)。既定は `proposed` |
| `user_story_persona_ja`、`_en` | text | 可 | 誰の |
| `user_story_job_ja`、`_en` | text | 可 | どの業務が |
| `user_story_change_ja`、`_en` | text | 可 | どう変わるか |
| `objective_ja`、`_en` | text | 可 | つながる Objective |
| `key_result_ja`、`_en` | text | 可 | つながる Key Result |
| `measure_event` | text | 可 | 測る行動イベントの名前。言語によらない |
| `measure_threshold_ja`、`_en` | text | 可 | 成功の閾値 |
| `baseline_nav_entries` | integer | 不可 | いまの、ナビの入口の数 |
| `baseline_concepts` | integer | 不可 | いまの、概念の数 |
| `baseline_settings` | integer | 不可 | いまの、設定の数 |
| `baseline_operations` | integer | 不可 | いまの、操作の数 |
| `created_at` | integer | 不可 | 作った日時 |

- ユーザーストーリーの 6 列(3 つの項目の日本語と英語)は、すべて入っているか、すべて NULL かのどちらかにする(`CHECK`)。測り方の 3 列も同じ
- Objective と Key Result は、それぞれ日本語と英語の両方が入っているか、両方が NULL かのどちらかにする(`CHECK`)
- Key Result があるなら、Objective もある(`CHECK`)。Objective だけがある状態は許す
- NULL は「まだ書かれていない」を表す。Gate は、この NULL を見て判定する。空文字は入らないので、「書かれているが中身がない」という状態はない
- 数の 4 列は 0 以上にする(`CHECK`)
- 索引は足さない。行は数十件までで、一覧は全件を読む
- いまの数を施策に持つのは、仮実装だからである。本来は、オントロジーのオブジェクトを数えて出す(ADR 0032)

### `initiative_candidates`: 案

施策の解き方の 1 つ(ADR 0046)。

| 列 | 型 | NULL | 説明 |
|---|---|---|---|
| `id` | text | 不可 | 主キー |
| `initiative_id` | text | 不可 | `initiatives.id` を参照 |
| `approach` | text | 不可 | 入れ方。`extend`(既存を広げる)、`replace`(置き換える)、`add`(別に足す) |
| `title_ja`、`title_en` | text | 不可 | 案の名前 |
| `summary_ja`、`summary_en` | text | 不可 | 何をするか |
| `reach` | integer | 不可 | 四半期あたりに届く人数。0 以上 |
| `impact` | real | 不可 | 0.25、0.5、1、2、3 のどれか |
| `confidence` | real | 不可 | 0 より大きく 1 以下 |
| `effort` | real | 不可 | 人週。0 より大きい |
| `nav_entries` | integer | 不可 | 計画後の、ナビの入口の数 |
| `concepts` | integer | 不可 | 計画後の、概念の数 |
| `settings` | integer | 不可 | 計画後の、設定の数 |
| `operations` | integer | 不可 | 計画後の、操作の数 |
| `reuses_ja`、`reuses_en` | text | 可 | 再利用する既存のもの。両方が入っているか、両方が NULL か(`CHECK`) |

- `approach` に `none`(作らない)はない。「作らない」は案ではなく、合意の前の確認がそろえば、どの施策でも選べる結論である
- RICE の値の範囲を `CHECK` にする。`effort > 0` なので、点数の計算で 0 で割らない。`impact` は 5 つの値だけを許す
- 計画後の数の 4 列は 0 以上にする(`CHECK`)
- 一意: `initiative_candidates_initiative_id_unq (initiative_id, id)`。決定からの複合外部キーの参照先である。施策から案を引く索引も兼ねる
- 同じ施策に、同じ入れ方の案が 2 つあってよい

### `initiative_decisions`: 決定

施策についての結論と理由(ADR 0031)。足すだけで、書き換えない。

| 列 | 型 | NULL | 説明 |
|---|---|---|---|
| `number` | integer | 不可 | 主キー。決定の ID は `LB-` にこの番号を付けたもの |
| `initiative_id` | text | 不可 | `initiatives.id` を参照 |
| `candidate_id` | text | 可 | 選んだ案。`initiative_id` と組にして、`initiative_candidates (initiative_id, id)` を参照。「作らない」のときは NULL |
| `conclusion` | text | 不可 | `build`(作る)、`reuse`(既存を活かす)、`merge`(統合する)、`trial`(小さく試す)、`dont_build`(作らない) |
| `reason` | text | 不可 | 理由 |
| `scheduled_on` | text | 可 | 合意した日程(`YYYY-MM-DD`)。「作らない」のときは NULL |
| `judged_on` | text | 可 | 成果を判定する日(`YYYY-MM-DD`)。「作らない」のときは NULL |
| `decided_by` | text | 不可 | 決めた人 |
| `decided_at` | integer | 不可 | 決めた日時 |
| `prompt` | text | 可 | 渡したプロンプト。「作らない」以外では必須 |

- 選んだ案は、同じ施策の案でなければならない。`(initiative_id, candidate_id)` の複合外部キーで守る。`candidate_id` が NULL の行は、検査されない
- 「作らない」の決定だけが、案、合意した日程、判定する日を持たない(`CHECK`)。「作らないのに案がある」決定も、「作るのに日程がない」決定も保存できない
- 「作らない」以外の決定は、プロンプトを必ず持つ(`CHECK`)。逆は縛らない。リリース済みのものを消す決定は、「作らない」でも削除の指示を渡すからである(ADR 0031)。仮実装では、「作らない」の決定にプロンプトを入れない
- 日付は `YYYY-MM-DD` の形だけを許す。判定する日は、合意した日程より前にならない(`CHECK`)
- 前の決定を指す列は持たない。施策の決定を番号の順に並べると、置き換えの履歴になる。いまの決定は、番号がいちばん大きい決定である
- 決定の新しさは、番号だけで決める。`decided_at` は表示のための値で、並べ替えには使わない
- 番号は API が決める。いちばん大きい番号に 1 を足し、その番号で行を足す。プロンプトに ID を入れてから保存するので、足したあとに番号を知るのでは間に合わない
- 2 人が同時に決めると、同じ番号になる。主キーの重複で片方が失敗し、API は 409 を返す
- 索引: `initiative_decisions_initiative_id_idx (initiative_id, number)`。施策のいまの決定と、決定の履歴を引く
- テーブルの名前を `decisions` にしないのは、仮のテーブルがその名前を使っているからである(下の「いまある `decisions` の扱い」)

## 4. SQL

Drizzle が作るマイグレーションは、次の形になる。実際のファイルは `bun run generate` の出力を使う。この SQL は SQLite で実行し、7 章の「DB が拒否する行」がすべて拒否されることを確かめてある。

```sql
CREATE TABLE `signals` (
  `id` text PRIMARY KEY NOT NULL,
  `kind` text NOT NULL,
  `quote_ja` text NOT NULL,
  `quote_en` text NOT NULL,
  `source_location` text NOT NULL,
  `source_position` text NOT NULL,
  `fetched_at` integer NOT NULL,
  CONSTRAINT `signals_kind_check`
    CHECK (`kind` IN ('deal', 'interview', 'inquiry', 'usage', 'competitor', 'survey')),
  CONSTRAINT `signals_not_blank_check`
    CHECK (length(trim(`quote_ja`)) > 0
       AND length(trim(`quote_en`)) > 0
       AND length(trim(`source_location`)) > 0
       AND length(trim(`source_position`)) > 0)
);
CREATE UNIQUE INDEX `signals_source_unq` ON `signals` (`kind`, `source_location`, `source_position`);
CREATE INDEX `signals_fetched_at_idx` ON `signals` (`fetched_at`);

CREATE TABLE `initiatives` (
  `id` text PRIMARY KEY NOT NULL,
  `title_ja` text NOT NULL,
  `title_en` text NOT NULL,
  `problem_ja` text NOT NULL,
  `problem_en` text NOT NULL,
  `status` text DEFAULT 'proposed' NOT NULL,
  `user_story_persona_ja` text,
  `user_story_persona_en` text,
  `user_story_job_ja` text,
  `user_story_job_en` text,
  `user_story_change_ja` text,
  `user_story_change_en` text,
  `objective_ja` text,
  `objective_en` text,
  `key_result_ja` text,
  `key_result_en` text,
  `measure_event` text,
  `measure_threshold_ja` text,
  `measure_threshold_en` text,
  `baseline_nav_entries` integer NOT NULL,
  `baseline_concepts` integer NOT NULL,
  `baseline_settings` integer NOT NULL,
  `baseline_operations` integer NOT NULL,
  `created_at` integer NOT NULL,
  CONSTRAINT `initiatives_status_check`
    CHECK (`status` IN ('proposed', 'in_review', 'agreed', 're_review')),
  CONSTRAINT `initiatives_user_story_check`
    CHECK ((`user_story_persona_ja` IS NULL) = (`user_story_persona_en` IS NULL)
       AND (`user_story_persona_ja` IS NULL) = (`user_story_job_ja` IS NULL)
       AND (`user_story_persona_ja` IS NULL) = (`user_story_job_en` IS NULL)
       AND (`user_story_persona_ja` IS NULL) = (`user_story_change_ja` IS NULL)
       AND (`user_story_persona_ja` IS NULL) = (`user_story_change_en` IS NULL)),
  CONSTRAINT `initiatives_alignment_check`
    CHECK ((`objective_ja` IS NULL) = (`objective_en` IS NULL)
       AND (`key_result_ja` IS NULL) = (`key_result_en` IS NULL)
       AND (`key_result_ja` IS NULL OR `objective_ja` IS NOT NULL)),
  CONSTRAINT `initiatives_measure_check`
    CHECK ((`measure_event` IS NULL) = (`measure_threshold_ja` IS NULL)
       AND (`measure_event` IS NULL) = (`measure_threshold_en` IS NULL)),
  CONSTRAINT `initiatives_baseline_check`
    CHECK (`baseline_nav_entries` >= 0 AND `baseline_concepts` >= 0
       AND `baseline_settings` >= 0 AND `baseline_operations` >= 0),
  CONSTRAINT `initiatives_not_blank_check`
    CHECK (length(trim(`title_ja`)) > 0
       AND length(trim(`title_en`)) > 0
       AND length(trim(`problem_ja`)) > 0
       AND length(trim(`problem_en`)) > 0
       AND length(trim(`user_story_persona_ja`)) > 0
       AND length(trim(`user_story_persona_en`)) > 0
       AND length(trim(`user_story_job_ja`)) > 0
       AND length(trim(`user_story_job_en`)) > 0
       AND length(trim(`user_story_change_ja`)) > 0
       AND length(trim(`user_story_change_en`)) > 0
       AND length(trim(`objective_ja`)) > 0
       AND length(trim(`objective_en`)) > 0
       AND length(trim(`key_result_ja`)) > 0
       AND length(trim(`key_result_en`)) > 0
       AND length(trim(`measure_event`)) > 0
       AND length(trim(`measure_threshold_ja`)) > 0
       AND length(trim(`measure_threshold_en`)) > 0)
);

CREATE TABLE `evidence` (
  `id` text PRIMARY KEY NOT NULL,
  `signal_id` text NOT NULL REFERENCES `signals`(`id`),
  `initiative_id` text NOT NULL REFERENCES `initiatives`(`id`),
  `created_at` integer NOT NULL
);
CREATE UNIQUE INDEX `evidence_signal_initiative_unq` ON `evidence` (`signal_id`, `initiative_id`);
CREATE INDEX `evidence_initiative_id_idx` ON `evidence` (`initiative_id`);

CREATE TABLE `initiative_candidates` (
  `id` text PRIMARY KEY NOT NULL,
  `initiative_id` text NOT NULL REFERENCES `initiatives`(`id`),
  `approach` text NOT NULL,
  `title_ja` text NOT NULL,
  `title_en` text NOT NULL,
  `summary_ja` text NOT NULL,
  `summary_en` text NOT NULL,
  `reach` integer NOT NULL,
  `impact` real NOT NULL,
  `confidence` real NOT NULL,
  `effort` real NOT NULL,
  `nav_entries` integer NOT NULL,
  `concepts` integer NOT NULL,
  `settings` integer NOT NULL,
  `operations` integer NOT NULL,
  `reuses_ja` text,
  `reuses_en` text,
  CONSTRAINT `initiative_candidates_approach_check`
    CHECK (`approach` IN ('extend', 'replace', 'add')),
  CONSTRAINT `initiative_candidates_rice_check`
    CHECK (`reach` >= 0 AND `impact` IN (0.25, 0.5, 1, 2, 3)
       AND `confidence` > 0 AND `confidence` <= 1 AND `effort` > 0),
  CONSTRAINT `initiative_candidates_counts_check`
    CHECK (`nav_entries` >= 0 AND `concepts` >= 0 AND `settings` >= 0 AND `operations` >= 0),
  CONSTRAINT `initiative_candidates_not_blank_check`
    CHECK (length(trim(`title_ja`)) > 0
       AND length(trim(`title_en`)) > 0
       AND length(trim(`summary_ja`)) > 0
       AND length(trim(`summary_en`)) > 0
       AND length(trim(`reuses_ja`)) > 0
       AND length(trim(`reuses_en`)) > 0),
  CONSTRAINT `initiative_candidates_reuses_check`
    CHECK ((`reuses_ja` IS NULL) = (`reuses_en` IS NULL))
);
-- 決定からの複合外部キーの参照先。主キーに施策の ID を足しただけなので、索引も兼ねる
CREATE UNIQUE INDEX `initiative_candidates_initiative_id_unq` ON `initiative_candidates` (`initiative_id`, `id`);

CREATE TABLE `initiative_decisions` (
  `number` integer PRIMARY KEY NOT NULL,
  `initiative_id` text NOT NULL REFERENCES `initiatives`(`id`),
  `candidate_id` text,
  `conclusion` text NOT NULL,
  `reason` text NOT NULL,
  `scheduled_on` text,
  `judged_on` text,
  `decided_by` text NOT NULL,
  `decided_at` integer NOT NULL,
  `prompt` text,
  -- 選んだ案は、同じ施策の案でなければならない。candidate_id が NULL の行は検査されない
  FOREIGN KEY (`initiative_id`, `candidate_id`)
    REFERENCES `initiative_candidates`(`initiative_id`, `id`),
  CONSTRAINT `initiative_decisions_conclusion_check`
    CHECK (`conclusion` IN ('build', 'reuse', 'merge', 'trial', 'dont_build')),
  CONSTRAINT `initiative_decisions_dont_build_check`
    CHECK ((`conclusion` = 'dont_build') = (`candidate_id` IS NULL)
       AND (`conclusion` = 'dont_build') = (`scheduled_on` IS NULL)
       AND (`conclusion` = 'dont_build') = (`judged_on` IS NULL)),
  CONSTRAINT `initiative_decisions_prompt_check`
    CHECK (`conclusion` = 'dont_build' OR `prompt` IS NOT NULL),
  CONSTRAINT `initiative_decisions_dates_check`
    CHECK (`scheduled_on` GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
       AND `judged_on` GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
       AND `judged_on` >= `scheduled_on`),
  CONSTRAINT `initiative_decisions_not_blank_check`
    CHECK (length(trim(`reason`)) > 0 AND length(trim(`decided_by`)) > 0
       AND length(trim(`prompt`)) > 0)
);
CREATE INDEX `initiative_decisions_initiative_id_idx` ON `initiative_decisions` (`initiative_id`, `number`);
```

## 5. 主な読み書き

行は数十件までを見込む。D1 への問い合わせは、1 リクエストで 5 回以内に収める。

| API | 読み書き |
|---|---|
| `GET /api/signals` | (読み取りの 3 つは、`locale` で指定された言語の列を返す)`signals` を `fetched_at` の新しい順に全件。`evidence` を全件。API の中で、声ごとの施策の ID にまとめる |
| `GET /api/initiatives` | `initiatives`、`initiative_candidates`、`evidence`、`initiative_decisions` をそれぞれ全件。API の中で、点数、件数、Gate、いまの決定を出して並べる |
| `GET /api/initiatives/{id}` | 施策 1 件。その施策の案、根拠(`signals` と結合)、番号が最大の決定 |
| `POST /api/demo/reset` | 書き込み: 決定を持つ施策の `initiatives.status` を `in_review` にする。`initiative_decisions` を、見本データの決定(8 章)を除いて消す。2 つを 1 つの `batch` にまとめる |
| `POST /api/initiatives/{id}/decisions` | 読み取り: 施策、案、根拠、番号の最大値。書き込み: `initiative_decisions` に 1 行足し、`initiatives.status` を `agreed` にする。2 つを 1 つの `batch` にまとめる |

- デモのやり直しは、決定を持つ施策の `status` を `in_review` にしてから、`initiative_decisions` を全件消す。2 つを 1 つの `batch` にまとめるので、「状態は合意なのに決定がない」という途中の状態は見えない
- 一覧を全件読むのは、行が少ないからである。SQL での集計や並べ替えより、点数と Gate を 1 か所(`packages/shared` の関数)で計算できることを優先する
- 行が増えたら、施策ごとの集計を SQL に移す。そのときも、点数と Gate の式は関数に残す

## 6. マイグレーション

| ファイル | 中身 | 作り方 |
|---|---|---|
| `0001_<名前>.sql` | テーブルを 5 つ足す | `packages/db` で `bun run generate` |
| `0002_seed_demo.sql` | 見本データを入れる | `drizzle-kit generate --custom --name=seed_demo` で空のファイルを作り、`INSERT` を書く |
| `0006_seed_callwell.sql` | 見本データを Callwell のものに入れ替える(8 章) | `drizzle-kit generate --custom --name=seed_callwell`。0002 の行を消してから入れる |
| `0009_seed_agreed.sql` | 合意済みの施策を 1 つ足す(8 章) | `drizzle-kit generate --custom --name=seed_agreed`。決定の番号は、使われたことのある番号の次にする |
| `0013_seed_callwell_recap.sql` | ピッチの「メモのページを作らない」の施策と声、決定を足す(8 章) | `drizzle-kit generate --custom --name seed_callwell_recap`。決定の番号は、0009 と同じく使われたことのある番号の次にする |

- どれも、テーブルの形を変えない。デプロイ済みのコードは、そのまま動く(AGENTS.md のマイグレーションのルール)
- `0006_seed_callwell.sql` は、0002 の見本の行を消す。その施策に付いた決定と成果の判定も消える。本番で、デモのあいだに付けた決定が残っていても、それごと消える
- 見本データをマイグレーションにするのは、本番とプレビューの D1 に入れる経路が、マイグレーションしかないからである。エージェントは、手元から本番の D1 に書かない
- 見本データを直すときは、新しいマイグレーションを足す。当てたあとのファイルを書き換えない
- 最初に入れるのは、8 章の案である。中身はあとから足していく(taiki が決めた)。足すたびに、名前に `_seed_` を含むマイグレーションを 1 つ作る
- 見本データのファイルが、テーブルの制約をすべて満たすことを、テストで確かめる。マイグレーションを当てた DB に `_seed_` のファイルを順に当て、失敗しないことを見る。足した見本データの誤りを、デプロイの前に CI で止めるためである
- テスト用の D1(`apps/api/src/test-support.ts`)は、名前に `_seed_` を含むファイルを当てない。テストは、必要な行を自分で作る
- テスト用の D1 は、Bun の SQLite である。SQLite は既定で外部キーを検査しないので、`PRAGMA foreign_keys = ON` を実行して D1 にそろえる

### いまある `decisions` の扱い

- `decisions` は、デプロイの経路を確かめるための仮のテーブルである(ADR 0040)。今回は、テーブルも、それを使う API と画面も変えない
- 新しい決定は `initiative_decisions` に入れる。2 つのテーブルのあいだで、データを移さない
- `decisions` をなくすのは、Trajectory(ADR 0035)を作るときである。手順は、使うのをやめるコードを先にデプロイし、別の PR でテーブルを消す

## 7. 整合性: ユースケースと、DB が守ること

### このテーブルで叶えるユースケース

| # | ユースケース | 使うテーブル |
|---|---|---|
| 1 | 声を新しい順に見る | `signals` |
| 2 | 声から、つながる施策をたどる | `signals`、`evidence`、`initiatives` |
| 3 | 施策から、根拠の声をたどる | `initiatives`、`evidence`、`signals` |
| 4 | どの施策にもつながらない声を持つ | `signals` |
| 5 | 1 つの声を、複数の施策の根拠にする | `evidence` |
| 6 | 施策を、いちばん点数の高い案の RICE で並べる | `initiatives`、`initiative_candidates` |
| 7 | 案どうしを、RICE と「いま → 計画後」の数で比べる | `initiatives`、`initiative_candidates` |
| 8 | Gate の 4 つを判定する | `initiatives`、`initiative_candidates`、`evidence` |
| 9 | 案を選んで決める(採用、小さく試す) | `initiative_decisions`、`initiatives` |
| 10 | 「作らない」と決める | `initiative_decisions`、`initiatives` |
| 11 | 決め直す。前の決定は残る | `initiative_decisions` |
| 12 | 施策のいまの決定と、決定の履歴を見る | `initiative_decisions` |
| 13 | `LB-n` から決定とプロンプトを引く | `initiative_decisions` |
| 14 | 渡したプロンプトを、あとからそのまま読む | `initiative_decisions` |

### DB が拒否する行

| 拒否する行 | 守る仕組み | 守られるユースケース |
|---|---|---|
| 出典や引用が空の声 | `NOT NULL` と `signals_not_blank_check` | 1、3 |
| 同じ出典の声の 2 行目 | `signals_source_unq` | 1、3 |
| 声か施策の片方しかない根拠。同じ組の 2 行目 | 外部キーと `evidence_signal_initiative_unq` | 2、3、5 |
| 根拠になっている声の削除。選ばれた案の削除 | 外部キー | 3、12 |
| ユーザーストーリーが一部だけ、または空文字の施策 | `initiatives_user_story_check`、`initiatives_not_blank_check` | 8 |
| Key Result だけがあって、Objective がない施策 | `initiatives_alignment_check` | 8 |
| 文章が片方の言語にしかない行(ユーザーストーリー、Objective、Key Result、測り方、再利用するもの) | `initiatives_user_story_check`、`initiatives_alignment_check`、`initiatives_measure_check`、`initiative_candidates_reuses_check` | 8、14 |
| 範囲の外の RICE の値。負の数 | `initiative_candidates_rice_check`、`*_counts_check`、`initiatives_baseline_check` | 6、7 |
| ほかの施策の案を選んだ決定 | 複合外部キー | 9 |
| 「作らない」なのに案や日程がある決定。それ以外なのに案や日程がない決定 | `initiative_decisions_dont_build_check` | 9、10 |
| 「作らない」以外なのに、プロンプトがない決定 | `initiative_decisions_prompt_check` | 14 |
| 日付の形が違う決定。判定する日が日程より前の決定 | `initiative_decisions_dates_check` | 9 |
| 同じ番号の決定 | 主キー | 13 |

### DB では守れない決まり

同じ事実を 2 か所に持っている箇所である。API とテストで守る。

| 決まり | なぜ 2 か所に持つか | どこで守るか |
|---|---|---|
| 施策の状態が `agreed` か `re_review` なら、決定が 1 件以上ある。`proposed` か `in_review` なら、決定がない | 再レビューかどうかは、決定からは出せない。状態の列が要る | 決定の追加と、状態の更新を、1 つの `batch` にまとめる。API のテストで確かめる。見本データも、この決まりに従う |
| 決定の結論は、選んだ案の入れ方に対応する(小さく試すを除く) | 決定は、決めた時点の事実の記録である。入れ方と結論の対応があとで変わっても、過去の決定を変えない | 結論を決めるのは、`packages/shared` の関数 1 つだけにする。その関数のテストで確かめる |
| 合意した時点で、Gate がそろっていた | Gate の結果は保存しない。施策の列と、案、根拠の件数から計算する | API が、決定を足す前に判定する。施策の列は、足したあとで書き換えない |

### この形では持てないもの

あとで足すと、テーブルの形が変わるものである。仮実装で省いた機能(9 章)とは別に挙げる。

| 持てないもの | 足すときに変わること |
|---|---|
| ワークスペースの区別 | すべてのテーブルに `workspace_id` を足し、一意の制約と索引の先頭に加える。デモは 1 ワークスペースなので、今回は持たない |
| どの根拠が、どの案の RICE の値を支えているか(ADR 0030) | 根拠は施策にしかつながらない。案と根拠をつなぐテーブルが要る |
| 根拠を結びつけたのが、エージェントか人か(ADR 0028 の「提案」と「確定」) | `evidence` に、結びつけた主体と状態の列が要る |
| 状態が変わった日時と理由 | 状態の変化を足していくテーブルが要る。Trajectory(ADR 0035)で持つ |
| 決めた時点の RICE のスコア | スコアは保存しない。決めた時点の値は、保存したプロンプトの文面にだけ残る。案の値を直せるようにするときは、決定にスコアを写す列を足す |
| 成果の判定の結果(ADR 0036) | 判定した値と、届いたかどうかを持つテーブルが要る |

## 8. 見本データ

Org ontology のサンプルと同じ、Callwell(保険のコールセンター向けの AI エージェント。作り物)のデータである。実在の顧客の発言を入れない。文章は、日本語と英語の両方を入れる(taiki が決めた)。下の表は、日本語の側だけを載せている。

はじめは、ピッチの例(請求の承認)のデータを `0002_seed_demo.sql` で入れていた。`0006_seed_callwell.sql` が、その行(と、その施策への決定)を消してから、下の行を入れる。

### 施策

| ID | 名前 | 状態 | Gate | 見せたいこと |
|---|---|---|---|---|
| `instant-ai-answer` | その場で AI の答え | レビュー中 | すべてそろう | 3 つの声が 1 つの困りごとにつながる。案を比べて合意し、プロンプトを渡す |
| `transfer-handoff-memo` | 転送の引き継ぎメモ | 提案 | 全体との整合が欠ける | Gate が合意を止める |
| `call-notes-automation` | 通話後の記録の自動化 | 提案 | 根拠と案が欠ける | 根拠のない施策は順位が付かず、合意もできない |
| `claim-status-lookup` | 請求の状況をその場で見る | 合意 | すべてそろう | 合意済みの施策が、決定とプロンプトを持って一覧の下に並ぶ |

どの施策も、いまの数は、ナビの入口 5、概念 12、設定 9、操作 7 とする。

### `instant-ai-answer` の案

| 入れ方 | 名前 | R | I | C | E | 点数 | 入口 | 概念 | 設定 | 操作 |
|---|---|---|---|---|---|---|---|---|---|---|
| 既存を広げる | 答えを、いまの通話画面に出す | 120 | 3 | 0.8 | 0.6 | 480.0 | 5 | 12 | 9 | 2 |
| 別に足す | 答え専用の画面を新しく作る | 120 | 3 | 0.8 | 2 | 144.0 | 6 | 14 | 12 | 4 |
| 置き換える | 約款の検索画面を、通話画面の答えに置き換える | 120 | 2 | 0.5 | 1 | 120.0 | 4 | 12 | 9 | 3 |

`transfer-handoff-memo` には、案が 1 つある(既存を広げる「転送に引き継ぎメモを付ける」、100 × 3 × 0.5 ÷ 0.5 = 300.0)。

`claim-status-lookup` には、案が 2 つある(既存を広げる「通話画面に請求の状況を出す」、100 × 2 × 0.8 ÷ 0.5 = 320.0 と、別に足す「請求の状況を調べる画面を新しく作る」、100 × 2 × 0.8 ÷ 2 = 80.0)。`0009_seed_agreed.sql` が、前者を採用した決定(結論は「既存を活かす」)を 1 つ入れる。

- 決定の番号は、使われたことのある番号(消したものも含む)の次にする。手元とプレビューの新しい D1 では `LB-1` になる。プロンプトは、`buildPrompt` が日本語で作る文面と同じで、ID の部分だけを番号から作る
- デモのやり直しは、この決定を消さない(`apps/api/src/demo/handlers.ts` の `seededAgreed`)。デモ中にこの施策に足した決定は、ほかと同じく消える

### 声

| 種類 | 引用(要旨) | つながる施策 |
|---|---|---|
| 商談 | 転送を半分にできないなら、導入を決められない。12 件の商談で同じ条件が出ている | `instant-ai-answer` |
| 問い合わせ | 保険金の質問のたびに、通話画面と約款の検索を行き来している | `instant-ai-answer` |
| 利用データ | 通話の 38% が、専門の担当への転送で終わっている | `instant-ai-answer` |
| インタビュー | 転送のたびに、最初から説明してもらっている | `transfer-handoff-memo` |
| 利用データ | 転送された通話の 4 割で、加入者が同じ説明を繰り返している | `transfer-handoff-memo` |
| 競合の動き | 競合が、通話のあとの記録を自動で書く機能を出した | なし |
| 問い合わせ | 請求がいまどうなっているか聞かれるたびに、保留にして請求のシステムを開いている | `claim-status-lookup` |
| 利用データ | 請求の状況の質問で、通話の 31% が平均 90 秒の保留になっている | `claim-status-lookup` |
| アンケート | 専門の担当の 6 割が、転送されてきた通話の経緯がわからないことを、いちばんの負担に挙げた | `transfer-handoff-memo` |

- 競合の動きの声は、どの施策にもつなげない。「根拠のリンクは 0 件でもよい」(ADR 0029)を画面で見せる
- 数値は、デモ用の対象アプリに合わせて直す(ピッチ台本の注意書きと同じ)

### ピッチの決定(`0013_seed_callwell_recap.sql`)

ピッチ(案 2)の流れに合わせる。オペレーターが頼んだメモのページは作らず、前回の通話のまとめを、いまの通話画面に出す。折り返しの予約は、小さく試す。デモのリセットは、この 3 つの決定を残す(`0009` の決定と同じ)。

| ID | 名前 | 決定 | 結論 | 案 | 根拠 |
|---|---|---|---|---|---|
| `notes-page` | メモのページ | LB-2 | 作らない | 別に足す「メモのページをサイドバーに足す」(20.0) | オペレーター 9 名のインタビュー |
| `call-recap` | コールリキャップ | LB-3 | 既存を活かす | 既存を広げる「前回の通話のまとめを、いまの通話画面に出す」(540.0)を選ぶ。ほかに「最後のメモ」の欄(210.0)、通話の履歴の画面(126.0) | かけ直し 41%、説明し直し 10 件中 6 件、更新の商談、要約はあるが開かれない |
| `callback-scheduling` | 通話の予約 | LB-4 | 小さく試す(2026-12-07 から 12-21 の 2 週間) | 既存を広げる「転送の代わりに、折り返しの時間を選んでもらう」(80.0) | 折り返しの 42% がつながらない、待たされた問い合わせ |

- 番号は、空の D1 に当てたときのものである
- 「作る」ではなく「既存を活かす」なのは、選んだ案が既存の通話画面を広げるからである(ADR 0032 の対応)

## 9. ADR の形へ寄せる道筋

仮実装で省いたものを足すときに、いまのテーブルをどう変えるかを書いておく。どれも、列やテーブルを足すことから始められる。

| 足すもの | 変えること |
|---|---|
| オントロジー(ADR 0028) | `objects` と `relations` を足す。`evidence` に `object_id`(NULL 可)を足す。ユーザーストーリーと `reuses` を、オブジェクトへの参照に置き換える。`baseline_*` と計画後の数を、オブジェクトを数えた値と差分に置き換える |
| Objective と Key Result(ADR 0036) | 専用のテーブルを足す。`initiatives.objective` と `key_result` を、参照に置き換える |
| 点数の計算し直しの記録(ADR 0030) | 前後の点数と、きっかけの根拠を持つテーブルを足す |
| 任せ方の段階と予算(ADR 0033) | 設定のテーブルを足す。プロンプトのテンプレートに項目を足す。保存済みのプロンプトは変えない |
| Trajectory(ADR 0035) | `trajectory_events` を足す。決定を足したときにイベントを書く。`decisions` を消す |
| 観測エージェント(ADR 0029) | `signals` の引用を、元の文(`quote`)と元の言語(`quote_locale`)に直す。翻訳を見せるなら、別の列に持ち、元の文と区別する。`evidence` は変えない |
| 3 つめの言語 | 列が言語の数だけ増える。そのときは、文章を言語ごとの行に持つテーブルへ移す。ただし、「片方だけが NULL」を `CHECK` で止められなくなる |
