-- Demo data for the pitch (plan 2): Callwell's operators asked for a notes page, and the team
-- decided not to build it. Build Call recap instead, and try callback scheduling small.
-- Everything here is fictional, in Japanese (_ja) and English (_en). No real customer's words.
-- Do not edit after it is applied: add a new `NNNN_seed_*.sql` migration instead.
-- Like 0009, this seed carries decisions, and the demo reset keeps them (apps/api/src/demo/handlers.ts).

INSERT INTO `initiatives` (
  `id`, `title_ja`, `title_en`, `problem_ja`, `problem_en`, `status`,
  `user_story_persona_ja`, `user_story_persona_en`,
  `user_story_job_ja`, `user_story_job_en`,
  `user_story_change_ja`, `user_story_change_en`,
  `objective_ja`, `objective_en`, `key_result_ja`, `key_result_en`,
  `measure_event`, `measure_threshold_ja`, `measure_threshold_en`,
  `baseline_nav_entries`, `baseline_concepts`, `baseline_settings`, `baseline_operations`,
  `created_at`
) VALUES
  (
    'notes-page',
    'メモのページ', 'Notes page',
    'オペレーターが、お客様ごとにメモを残せるページをサイドバーに欲しがっている。前回の通話で何を話したかを、毎回お客様に聞き直している',
    'Operators want a page in the sidebar to keep notes on each caller. They ask the caller every time what was said on the last call',
    'proposed',
    'コールセンターのオペレーター', 'Call center operator',
    'かけ直してきたお客様の電話に出る業務', 'Taking a call from someone who called before',
    '前回の通話で話したことを、お客様に聞き直さずに確かめられる', 'Check what was said on the last call without asking the caller again',
    '保険会社への売上を伸ばす', 'Grow insurer revenue',
    '売上継続率(NRR)を 108% から 120% にする', 'Raise net revenue retention from 108% to 120%',
    'caller_note_viewed', 'かけ直しの通話の半分以上で、メモが開かれる', 'Notes are opened on at least half of repeat calls',
    5, 12, 9, 7,
    1796266800000
  ),
  (
    'call-recap',
    'コールリキャップ', 'Call recap',
    '通話の 41% が同じ請求についてのかけ直しで、その 10 件中 6 件でお客様が一から説明し直している。前回の通話の記録はあるが、通話画面に出ていない',
    '41% of calls follow up on the same claim, and in 6 of 10 the caller explains everything again. The last call is on record, but not on the call screen',
    'proposed',
    'コールセンターのオペレーター', 'Call center operator',
    'かけ直してきたお客様の電話に出る業務', 'Taking a call from someone who called before',
    'お客様に聞き直さずに、前回の通話の続きから話せる', 'Pick up where the last call left off, without asking the caller again',
    '保険会社への売上を伸ばす', 'Grow insurer revenue',
    '売上継続率(NRR)を 108% から 120% にする', 'Raise net revenue retention from 108% to 120%',
    'call_recap_viewed', 'かけ直しの通話で、お客様が説明し直す割合が 3 割以下', 'No more than 30% of repeat calls have the caller explain again',
    5, 12, 9, 7,
    1796266800000
  ),
  (
    'callback-scheduling',
    '通話の予約', 'Callback scheduling',
    '専門の担当からの折り返しがいつ来るかわからず、お客様が電話の前で待っている。折り返しの 42% がつながらない',
    'Callers do not know when a specialist will call back, so they wait by the phone. 42% of callbacks do not get through',
    'proposed',
    '保険の加入者', 'Policyholder',
    '専門の担当からの折り返しを待つ', 'Waiting for a specialist to call back',
    '都合のいい時間を選んで、一度で専門の担当と話せる', 'Pick a time that works and reach the specialist on the first try',
    '保険会社への売上を伸ばす', 'Grow insurer revenue',
    '保険会社への成約率を 22% から 30% にする', 'Raise the insurer win rate from 22% to 30%',
    'callback_booked', '予約した折り返しが一度でつながる割合が 85% 以上', 'At least 85% of booked callbacks get through on the first try',
    5, 12, 9, 7,
    1796266800000
  );
--> statement-breakpoint

INSERT INTO `signals` (
  `id`, `kind`, `quote_ja`, `quote_en`, `source_location`, `source_position`, `fetched_at`
) VALUES
  (
    'sig-interview-notes-page', 'interview',
    'お客様ごとにメモを残せるページがほしい。前に何を話したか、毎回お客様に聞き直している',
    'We want a page to keep notes on each caller. Every time, we ask them what we talked about before',
    'demo:interview/operators-2026-11', '9 名のオペレーター', 1795402800000
  ),
  (
    'sig-usage-repeat-calls', 'usage',
    '通話の 41% が、同じ請求についてのかけ直し',
    '41% of calls follow up on the same claim',
    'demo:usage/repeat-calls-weekly', '2026-W48', 1796094000000
  ),
  (
    'sig-interview-explain-again', 'interview',
    'かけ直しの電話の 10 件中 6 件で、お客様が一から説明し直している',
    'In 6 of 10 repeat calls, the caller explains everything again',
    'demo:interview/2026-11-27-call-review', 't=12:40', 1795748400000
  ),
  (
    'sig-deal-renewal-repeat', 'deal',
    'お客様が、電話のたびに同じ請求を説明している。更新はそれを直せるかどうかにかかっている',
    'Our customers explain the same claim on every call. Renewal depends on fixing that',
    'demo:crm/renewal-northwind', '¶3', 1795834800000
  ),
  (
    'sig-usage-summary-exists', 'usage',
    '通話の 96% には、通話のあとに要約がもう作られている。オペレーターがそれを開くのは 4% だけ',
    '96% of calls already get a summary after the call. Operators open it on only 4% of them',
    'demo:usage/call-summary-weekly', '2026-W48', 1796007600000
  ),
  (
    'sig-inquiry-callback-wait', 'inquiry',
    '折り返しの電話がいつ来るかわからず、一日中電話の前で待っていた',
    'I had no idea when the callback would come, so I waited by the phone all day',
    'demo:support/thread-3214', '#1', 1795575600000
  ),
  (
    'sig-usage-callback-missed', 'usage',
    '専門の担当からの折り返しの 42% が、お客様につながらない',
    '42% of callbacks from specialists do not reach the caller',
    'demo:usage/callbacks-weekly', '2026-W48', 1796266800000
  );
--> statement-breakpoint

INSERT INTO `evidence` (`id`, `signal_id`, `initiative_id`, `created_at`) VALUES
  ('ev-interview-notes-page', 'sig-interview-notes-page', 'notes-page', 1796266800000),
  ('ev-usage-repeat-calls', 'sig-usage-repeat-calls', 'call-recap', 1796266800000),
  ('ev-interview-explain-again', 'sig-interview-explain-again', 'call-recap', 1796266800000),
  ('ev-deal-renewal-repeat', 'sig-deal-renewal-repeat', 'call-recap', 1796266800000),
  ('ev-usage-summary-exists', 'sig-usage-summary-exists', 'call-recap', 1796266800000),
  ('ev-inquiry-callback-wait', 'sig-inquiry-callback-wait', 'callback-scheduling', 1796266800000),
  ('ev-usage-callback-missed', 'sig-usage-callback-missed', 'callback-scheduling', 1796266800000);
--> statement-breakpoint

-- RICE: 40 × 1 × 0.5 ÷ 1 = 20, 120 × 3 × 0.75 ÷ 0.5 = 540 (the pitch's Call recap),
-- 70 × 3 × 0.5 ÷ 0.5 = 210, 120 × 3 × 0.7 ÷ 2 = 126, and 80 × 2 × 0.5 ÷ 1 = 80.
INSERT INTO `initiative_candidates` (
  `id`, `initiative_id`, `approach`,
  `title_ja`, `title_en`, `summary_ja`, `summary_en`,
  `reach`, `impact`, `confidence`, `effort`,
  `nav_entries`, `concepts`, `settings`, `operations`,
  `reuses_ja`, `reuses_en`
) VALUES
  (
    'notes-page-add', 'notes-page', 'add',
    'メモのページをサイドバーに足す',
    'Add a notes page to the sidebar',
    'お客様ごとのメモのテーブルと、一覧・検索・編集のページを新しく作る',
    'Build a new table of notes per caller, with a page to list, search and edit them',
    40, 1, 0.5, 1,
    6, 13, 9, 10,
    NULL, NULL
  ),
  (
    'call-recap-extend', 'call-recap', 'extend',
    '前回の通話のまとめを、いまの通話画面に出す',
    'Show the last call''s recap in the call screen we already have',
    '請求ごとに通話を 1 対多でつなぎ、通話ごとの要約を、オペレーターがいつも使う通話画面に出す。画面もメニューも増やさない',
    'Link each call to its claim, one to many, and show each call''s summary in the call screen operators already use. No new screen or menu',
    120, 3, 0.75, 0.5,
    5, 12, 9, 7,
    '通話画面と、通話・保険金請求のオブジェクト、通話の要約', 'The call screen, the call and claim objects, and the call summaries'
  ),
  (
    'call-recap-last-note', 'call-recap', 'extend',
    'お客様に「最後のメモ」の欄を足す',
    'Add a last note field to the caller',
    'お客様のオブジェクトに最後のメモの欄を 1 つ足し、通話画面に出す。新しいメモを書くと上書きされる',
    'Add one last note field to the caller and show it in the call screen. A new note replaces the old one',
    70, 3, 0.5, 0.5,
    5, 12, 9, 8,
    'お客様のオブジェクトと通話画面', 'The caller object and the call screen'
  ),
  (
    'call-recap-add', 'call-recap', 'add',
    '通話の履歴の画面を新しく作る',
    'Build a new screen for call history',
    'お客様ごとの通話の履歴と要約を一覧にする画面を、新しく作る',
    'Build a new screen that lists each caller''s calls and their summaries',
    120, 3, 0.7, 2,
    6, 13, 9, 9,
    NULL, NULL
  ),
  (
    'callback-scheduling-extend', 'callback-scheduling', 'extend',
    '転送の代わりに、折り返しの時間を選んでもらう',
    'Let the caller pick a callback time instead of a transfer',
    '転送しようとしたときに専門の担当の空き時間を出し、お客様がその場で折り返しの時間を選べるようにする。まず 1 つのチームで 2 週間試す',
    'When a call would be transferred, show the specialists'' open slots so the caller can pick a callback time on the spot. Try it with one team for two weeks first',
    80, 2, 0.5, 1,
    5, 13, 10, 7,
    '転送とキュー、担当者のスキルのオブジェクト', 'The transfer, queue and specialist skill objects'
  );
--> statement-breakpoint

-- The decisions, in the order they were made. Each takes the next free number: above every number
-- used so far, deleted ones included (migration 0005). The prompts are what `buildPrompt` makes
-- for them in Japanese, with `{{id}}` where the decision's id goes.
INSERT INTO `initiative_decisions` (
  `number`, `initiative_id`, `candidate_id`, `conclusion`, `reason`,
  `scheduled_on`, `judged_on`, `decided_by`, `decided_at`, `prompt`
)
SELECT
  `n`, 'notes-page', NULL, 'dont_build',
  'メモのページは作らない。オペレーターが知りたいのは前回の通話で話したことで、それは通話の記録と要約にもうある(要約は通話の 96% で作られている)。メモのテーブルは通話の記録と重複し、画面と覚えることが 1 つずつ増える。代わりに、前回の通話のまとめを通話画面に出す(コールリキャップ)',
  NULL, NULL, 'Alex Rivera(Callwell PdM)', 1796360400000,
  NULL
FROM (
  SELECT max(
    coalesce((SELECT max(`last`) FROM `decision_number_high_water`), 0),
    coalesce((SELECT max(`number`) FROM `initiative_decisions`), 0)
  ) + 1 AS `n`
);
--> statement-breakpoint
INSERT INTO `initiative_decisions` (
  `number`, `initiative_id`, `candidate_id`, `conclusion`, `reason`,
  `scheduled_on`, `judged_on`, `decided_by`, `decided_at`, `prompt`
)
SELECT
  `n`, 'call-recap', 'call-recap-extend', 'reuse',
  'かけ直しが通話の 41% で、その 10 件中 6 件でお客様が説明し直している。前回の通話の要約を、いまの通話画面に出せば、画面も操作も増やさずに解ける。メモのページの代わりにこれを作る',
  '2026-12-07', '2027-01-11', 'Alex Rivera(Callwell PdM)', 1796361000000,
  replace('# [{{id}}] 前回の通話のまとめを、いまの通話画面に出す

## 決定
- 結論: 既存を活かす(入れ方: 既存を広げる)
- 理由: かけ直しが通話の 41% で、その 10 件中 6 件でお客様が説明し直している。前回の通話の要約を、いまの通話画面に出せば、画面も操作も増やさずに解ける。メモのページの代わりにこれを作る
- 合意した日程: 2026-12-07
- 成果を判定する日: 2027-01-11

## 誰の、どの行動を変えるか
- 誰の: コールセンターのオペレーター
- どの業務: かけ直してきたお客様の電話に出る業務
- どう変わるか: お客様に聞き直さずに、前回の通話の続きから話せる

## 根拠
- 「通話の 41% が、同じ請求についてのかけ直し」(利用データ、demo:usage/repeat-calls-weekly 2026-W48、2026-12-01 取得)
- 「通話の 96% には、通話のあとに要約がもう作られている。オペレーターがそれを開くのは 4% だけ」(利用データ、demo:usage/call-summary-weekly 2026-W48、2026-11-30 取得)
- 「お客様が、電話のたびに同じ請求を説明している。更新はそれを直せるかどうかにかかっている」(商談、demo:crm/renewal-northwind ¶3、2026-11-28 取得)
- 「かけ直しの電話の 10 件中 6 件で、お客様が一から説明し直している」(インタビュー、demo:interview/2026-11-27-call-review t=12:40、2026-11-27 取得)

## 測り方
- 行動イベント: call_recap_viewed
- 成功の閾値: かけ直しの通話で、お客様が説明し直す割合が 3 割以下

## つながる目標
- Objective: 保険会社への売上を伸ばす
- Key Result: 売上継続率(NRR)を 108% から 120% にする

## 製品への影響
- 再利用する既存のもの: 通話画面と、通話・保険金請求のオブジェクト、通話の要約
- ナビの入口 5 → 5、概念 12 → 12、設定 9 → 9、操作 7 → 7

## 比べた案(決めた時点の RICE)
- [選んだ案] 前回の通話のまとめを、いまの通話画面に出す(既存を広げる): 540.0
- お客様に「最後のメモ」の欄を足す(既存を広げる): 210.0
- 通話の履歴の画面を新しく作る(別に足す): 126.0

## 進め方
- PR のタイトルの末尾に [{{id}}] を付ける。複数の PR を出すときも、すべてに付ける
- ここに書かれていない機能を足さない
', '{{id}}', 'LB-' || `n`)
FROM (
  SELECT max(
    coalesce((SELECT max(`last`) FROM `decision_number_high_water`), 0),
    coalesce((SELECT max(`number`) FROM `initiative_decisions`), 0)
  ) + 1 AS `n`
);
--> statement-breakpoint
INSERT INTO `initiative_decisions` (
  `number`, `initiative_id`, `candidate_id`, `conclusion`, `reason`,
  `scheduled_on`, `judged_on`, `decided_by`, `decided_at`, `prompt`
)
SELECT
  `n`, 'callback-scheduling', 'callback-scheduling-extend', 'trial',
  '折り返しの 42% がつながらないが、予約で減るかはまだわからない。1 つのチームで 2 週間だけ試し、一度でつながる割合で続けるかを決める',
  '2026-12-07', '2026-12-21', 'Alex Rivera(Callwell PdM)', 1796361600000,
  replace('# [{{id}}] 転送の代わりに、折り返しの時間を選んでもらう

## 決定
- 結論: 小さく試す(入れ方: 既存を広げる)
- 理由: 折り返しの 42% がつながらないが、予約で減るかはまだわからない。1 つのチームで 2 週間だけ試し、一度でつながる割合で続けるかを決める
- 合意した日程: 2026-12-07
- 成果を判定する日: 2026-12-21

## 誰の、どの行動を変えるか
- 誰の: 保険の加入者
- どの業務: 専門の担当からの折り返しを待つ
- どう変わるか: 都合のいい時間を選んで、一度で専門の担当と話せる

## 根拠
- 「専門の担当からの折り返しの 42% が、お客様につながらない」(利用データ、demo:usage/callbacks-weekly 2026-W48、2026-12-03 取得)
- 「折り返しの電話がいつ来るかわからず、一日中電話の前で待っていた」(問い合わせ、demo:support/thread-3214 #1、2026-11-25 取得)

## 測り方
- 行動イベント: callback_booked
- 成功の閾値: 予約した折り返しが一度でつながる割合が 85% 以上

## つながる目標
- Objective: 保険会社への売上を伸ばす
- Key Result: 保険会社への成約率を 22% から 30% にする

## 製品への影響
- 再利用する既存のもの: 転送とキュー、担当者のスキルのオブジェクト
- ナビの入口 5 → 5、概念 12 → 13、設定 9 → 10、操作 7 → 7

## 比べた案(決めた時点の RICE)
- [選んだ案] 転送の代わりに、折り返しの時間を選んでもらう(既存を広げる): 80.0

## 進め方
- PR のタイトルの末尾に [{{id}}] を付ける。複数の PR を出すときも、すべてに付ける
- ここに書かれていない機能を足さない
', '{{id}}', 'LB-' || `n`)
FROM (
  SELECT max(
    coalesce((SELECT max(`last`) FROM `decision_number_high_water`), 0),
    coalesce((SELECT max(`number`) FROM `initiative_decisions`), 0)
  ) + 1 AS `n`
);
--> statement-breakpoint

-- An initiative is agreed if and only if it has a decision (physical-design.md section 7).
UPDATE `initiatives` SET `status` = 'agreed'
WHERE `id` IN ('notes-page', 'call-recap', 'callback-scheduling');
