-- Demo data: proofread the Japanese of the demo initiatives, candidates and the seeded decision
-- (0006_seed_callwell.sql, 0009_seed_agreed.sql), after the voices in 0012_seed_ja_copy.sql. The
-- seeded decision keeps the prompt `buildPrompt` made for it, so the same texts are rewritten in it,
-- with the approach labels renamed in packages/shared/src/conclusion.ts. English columns do not change.
-- Do not edit after it is applied: add a new `NNNN_seed_*.sql` migration instead.

UPDATE `initiatives` SET
  `problem_ja` = '保険金の質問に答えるまでに、通話画面と約款の検索を行き来して 7 回操作し、通話の 38% が専門担当者への転送で終わっている',
  `user_story_change_ja` = '専門担当者に回さずに、最初の通話で回答まで終えられる'
WHERE `id` = 'instant-ai-answer';
--> statement-breakpoint
UPDATE `initiatives` SET
  `problem_ja` = '転送先の担当者が経緯を知らず、加入者が最初から説明し直している',
  `user_story_persona_ja` = '専門担当者',
  `user_story_change_ja` = '加入者に聞き直さずに、前の担当者の続きから話せる',
  `measure_threshold_ja` = '転送された通話で、加入者が説明し直す割合が 20% 以下'
WHERE `id` = 'transfer-handoff-memo';
--> statement-breakpoint
UPDATE `initiatives` SET
  `problem_ja` = '通話後の記録を手で書いていて、同じ内容を通話画面と請求システムの両方に入力している',
  `user_story_job_ja` = '通話後に記録を残す業務',
  `user_story_change_ja` = '通話が終わった時点で、記録ができあがっている'
WHERE `id` = 'call-notes-automation';
--> statement-breakpoint
UPDATE `initiatives` SET
  `problem_ja` = '加入者に請求の進み具合を聞かれると、通話を保留にして、請求システムを別に開いて調べている',
  `user_story_change_ja` = '通話を保留にせずに、通話画面のまま請求状況を答えられる',
  `measure_threshold_ja` = '請求状況の問い合わせで、保留になる通話の割合が 10% 以下'
WHERE `id` = 'claim-status-lookup';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `title_ja` = '既存の通話画面に答えを出す',
  `summary_ja` = '通話中の保険金請求と約款をもとに、通話画面の中に答えを出す。否認された請求と係争中の請求には AI は答えず、専門担当者に回す'
WHERE `id` = 'instant-ai-answer-extend';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `summary_ja` = '保険金の質問に答えるための画面と、専門担当者のテーブルを新しく作る'
WHERE `id` = 'instant-ai-answer-add';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `title_ja` = '約款の検索画面を、通話画面での回答に置き換える',
  `summary_ja` = '約款の検索画面をなくし、検索と回答を通話画面にまとめる'
WHERE `id` = 'instant-ai-answer-replace';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `summary_ja` = '転送するときに、それまでの発話の要点をまとめたメモを付け、転送先の通話画面に表示する'
WHERE `id` = 'transfer-handoff-memo-extend';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `title_ja` = '通話画面に請求状況を出す',
  `summary_ja` = '通話中の加入者の請求を探し、進み具合と次の手順を通話画面の横に表示する'
WHERE `id` = 'claim-status-lookup-extend';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `title_ja` = '請求状況を調べる画面を新しく作る',
  `summary_ja` = '請求番号や加入者名で検索して、請求状況を確認する画面を新しく作る'
WHERE `id` = 'claim-status-lookup-add';
--> statement-breakpoint
UPDATE `initiative_decisions` SET
  `reason` = '平均 90 秒の保留がなくなり、既存の通話画面と請求のオブジェクトだけで作れる',
  `prompt` = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(`prompt`,
    '保留が平均 90 秒からなくなり、いまある通話画面と請求のオブジェクトだけで作れる',
    '平均 90 秒の保留がなくなり、既存の通話画面と請求のオブジェクトだけで作れる'),
    '通話を保留にせずに、通話画面のまま請求の状況を答えられる',
    '通話を保留にせずに、通話画面のまま請求状況を答えられる'),
    '請求がいまどうなっているか聞かれるたびに、保留にして請求のシステムを開いている',
    '請求の進み具合を聞かれるたびに、通話を保留にして請求システムを開いている'),
    '請求の状況の質問で、通話の 31% が平均 90 秒の保留になっている',
    '請求状況の問い合わせでは、通話の 31% で平均 90 秒の保留が発生している'),
    '請求の状況の質問で、保留になる通話の割合が 10% 以下',
    '請求状況の問い合わせで、保留になる通話の割合が 10% 以下'),
    '通話画面に請求の状況を出す',
    '通話画面に請求状況を出す'),
    '請求の状況を調べる画面を新しく作る',
    '請求状況を調べる画面を新しく作る'),
    '既存を広げる',
    '既存を拡張する'),
    '別に足す',
    '新しく追加する')
WHERE `initiative_id` = 'claim-status-lookup';
--> statement-breakpoint
UPDATE `initiatives` SET
  `problem_ja` = '専門担当者からの折り返しがいつ来るかわからず、お客様が電話の前で待っている。折り返しの 42% がつながらない',
  `user_story_job_ja` = '専門担当者からの折り返しを待つ',
  `user_story_change_ja` = '都合のいい時間を選んで、一度で専門担当者と話せる'
WHERE `id` = 'callback-scheduling';
--> statement-breakpoint
UPDATE `initiatives` SET
  `measure_threshold_ja` = 'かけ直しの通話で、お客様が説明し直す割合が 30% 以下'
WHERE `id` = 'call-recap';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = 'お客様が、電話のたびに同じ請求を説明している。契約の更新は、これを解決できるかどうかにかかっている' WHERE `id` = 'sig-deal-renewal-repeat';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '通話の 96% で通話後の要約がすでに作られているが、オペレーターが開くのは 4% だけ' WHERE `id` = 'sig-usage-summary-exists';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '専門担当者からの折り返しの 42% が、お客様につながらない' WHERE `id` = 'sig-usage-callback-missed';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `title_ja` = '前回の通話のまとめを、既存の通話画面に出す',
  `summary_ja` = '1 つの請求に複数の通話をひもづけ、通話ごとの要約を、オペレーターがいつも使う通話画面に出す。画面もメニューも増やさない'
WHERE `id` = 'call-recap-extend';
--> statement-breakpoint
UPDATE `initiative_candidates` SET
  `summary_ja` = '転送しようとしたときに専門担当者の空き時間を出し、お客様がその場で折り返しの時間を選べるようにする。まず 1 つのチームで 2 週間試す'
WHERE `id` = 'callback-scheduling-extend';
--> statement-breakpoint
UPDATE `initiative_decisions` SET
  `reason` = REPLACE(`reason`, 'いまの通話画面に出せば', '既存の通話画面に出せば'),
  `prompt` = REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(REPLACE(`prompt`,
    '前回の通話のまとめを、いまの通話画面に出す',
    '前回の通話のまとめを、既存の通話画面に出す'),
    'いまの通話画面に出せば',
    '既存の通話画面に出せば'),
    'かけ直しの通話で、お客様が説明し直す割合が 3 割以下',
    'かけ直しの通話で、お客様が説明し直す割合が 30% 以下'),
    'お客様が、電話のたびに同じ請求を説明している。更新はそれを直せるかどうかにかかっている',
    'お客様が、電話のたびに同じ請求を説明している。契約の更新は、これを解決できるかどうかにかかっている'),
    '通話の 96% には、通話のあとに要約がもう作られている。オペレーターがそれを開くのは 4% だけ',
    '通話の 96% で通話後の要約がすでに作られているが、オペレーターが開くのは 4% だけ'),
    '専門の担当',
    '専門担当者'),
    '(入れ方: 既存を広げる)',
    '(入れ方: 既存を拡張する)'),
    '(既存を広げる): ',
    '(既存を拡張する): '),
    '(別に足す): ',
    '(新しく追加する): ')
WHERE `initiative_id` IN ('call-recap', 'callback-scheduling');
