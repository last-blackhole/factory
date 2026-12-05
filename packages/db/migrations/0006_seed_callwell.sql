-- Demo data for the signals screen and the Decision room, about Callwell: the made-up AI agent for
-- insurance call centers that the Org ontology, the landing page and the pitch use
-- (docs/design/physical-design.md section 8). It replaces the invoice approval demo of 0002.
-- Everything here is fictional, in Japanese (_ja) and English (_en). No real customer's words.
-- Do not edit after it is applied: add a new `NNNN_seed_*.sql` migration instead.
-- No decisions are seeded, so every initiative is `proposed` or `in_review`.

-- First, the rows of 0002 go, with any decision made on them in the demo. Children before parents,
-- so the foreign keys hold at every step. A trigger keeps the largest deleted decision number, so
-- no later decision reuses it (migration 0005).
DELETE FROM `decision_results` WHERE `decision_number` IN (
  SELECT `number` FROM `initiative_decisions`
  WHERE `initiative_id` IN ('invoice-approval', 'csv-encoding', 'bulk-approval')
);
--> statement-breakpoint
DELETE FROM `initiative_decisions`
WHERE `initiative_id` IN ('invoice-approval', 'csv-encoding', 'bulk-approval');
--> statement-breakpoint
DELETE FROM `evidence`
WHERE `initiative_id` IN ('invoice-approval', 'csv-encoding', 'bulk-approval')
  OR `signal_id` IN (
    'sig-deal-approval', 'sig-inquiry-approval-button', 'sig-inquiry-approval-history',
    'sig-interview-csv', 'sig-usage-csv', 'sig-competitor-bulk'
  );
--> statement-breakpoint
DELETE FROM `initiative_candidates`
WHERE `initiative_id` IN ('invoice-approval', 'csv-encoding', 'bulk-approval');
--> statement-breakpoint
DELETE FROM `initiatives` WHERE `id` IN ('invoice-approval', 'csv-encoding', 'bulk-approval');
--> statement-breakpoint
DELETE FROM `signals` WHERE `id` IN (
  'sig-deal-approval', 'sig-inquiry-approval-button', 'sig-inquiry-approval-history',
  'sig-interview-csv', 'sig-usage-csv', 'sig-competitor-bulk'
);
--> statement-breakpoint

-- The three Gate states of the demo stay as they were: all four met, alignment missing, and
-- neither evidence nor options.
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
    'instant-ai-answer',
    'その場で AI の答え', 'Instant AI answers',
    '保険金の質問に答えるのに、通話画面と約款の検索を行き来して 7 回操作し、通話の 38% が専門の担当への転送で終わっている',
    'Answering a claim question takes 7 operations across the call screen and the policy search, and 38% of calls end in a transfer to a specialist',
    'in_review',
    'コールセンターのオペレーター', 'Call center operator',
    '加入者からの保険金の質問に答える業務', 'Answering policyholders'' questions about their claims',
    '専門の担当に回さずに、最初の電話で答えまで終えられる', 'Finish with an answer on the first call, without passing it to a specialist',
    '保険会社への売上を伸ばす', 'Grow insurer revenue',
    '保険会社への成約率を 22% から 30% にする', 'Raise the insurer win rate from 22% to 30%',
    'claim_answered_in_call', '保険金の質問で、転送で終わる通話の割合が 19% 以下', 'No more than 19% of claim calls end in a transfer',
    5, 12, 9, 7,
    1796094000000
  ),
  (
    'transfer-handoff-memo',
    '転送の引き継ぎメモ', 'Transfer handoff memo',
    '転送された先の担当が経緯を知らず、加入者が最初から説明し直している',
    'The specialist a call is transferred to does not know what happened, so the policyholder explains everything again',
    'proposed',
    '専門の担当', 'Claims specialist',
    '転送されてきた通話を引き継ぐ業務', 'Taking over a call that was transferred',
    '加入者に聞き直さずに、前の担当の続きから話せる', 'Pick up where the last person left off, without asking the policyholder again',
    NULL, NULL, NULL, NULL,
    'transfer_memo_viewed', '転送された通話で、加入者が説明をやり直す割合が 2 割以下', 'No more than 20% of transferred calls have the policyholder explain again',
    5, 12, 9, 7,
    1796094000000
  ),
  (
    'call-notes-automation',
    '通話後の記録の自動化', 'Automated after-call notes',
    '通話のあとの記録を手で書いていて、同じ内容を通話画面と請求の両方に入力している',
    'Operators write after-call notes by hand and enter the same details in both the call screen and the claim',
    'proposed',
    'コールセンターのオペレーター', 'Call center operator',
    '通話が終わったあとに記録を残す業務', 'Writing up a call after it ends',
    '通話が終わったときには、記録ができあがっている', 'Have the notes ready by the time the call ends',
    '保険会社への売上を伸ばす', 'Grow insurer revenue',
    '売上継続率(NRR)を 108% から 120% にする', 'Raise net revenue retention from 108% to 120%',
    'call_notes_completed', '通話の終了から記録の完了までの中央値が 1 分以下', 'Median time from the end of a call to finished notes is 1 minute or less',
    5, 12, 9, 7,
    1796094000000
  );
--> statement-breakpoint

INSERT INTO `signals` (
  `id`, `kind`, `quote_ja`, `quote_en`, `source_location`, `source_position`, `fetched_at`
) VALUES
  (
    'sig-deal-transfer', 'deal',
    '転送を半分にできないなら、導入を決められない。12 件の商談で同じ条件が出ている',
    'If you cannot halve our transfers, we cannot sign. The same condition came up in 12 deals',
    'demo:crm/opportunity-0412', '¶2', 1795834800000
  ),
  (
    'sig-inquiry-policy-search', 'inquiry',
    '保険金の質問のたびに、通話画面と約款の検索を行き来している。答えを探しているうちに加入者を待たせてしまう',
    'Every claim question sends me back and forth between the call screen and the policy search. The policyholder waits while I look for the answer',
    'demo:support/thread-3107', '#2', 1796094000000
  ),
  (
    'sig-usage-transfer-rate', 'usage',
    '通話の 38% が、専門の担当への転送で終わっている',
    '38% of calls end in a transfer to a specialist',
    'demo:usage/call-outcomes-weekly', '2026-W48', 1796180400000
  ),
  (
    'sig-interview-handoff', 'interview',
    '転送のたびに、最初から説明してもらっている',
    'Every time a call is transferred, we have them explain it all from the start',
    'demo:interview/2026-11-24-b', 't=08:30', 1795662000000
  ),
  (
    'sig-usage-repeat-explain', 'usage',
    '転送された通話の 4 割で、加入者が同じ説明を繰り返している',
    'In 40% of transferred calls, the policyholder repeats the same explanation',
    'demo:usage/transfer-journey-weekly', '2026-W48', 1796007600000
  ),
  (
    'sig-competitor-call-notes', 'competitor',
    '競合が、通話のあとの記録を自動で書く機能を出した',
    'A competitor released a feature that writes after-call notes automatically',
    'demo:competitor-watch/0011', '#1', 1795921200000
  );
--> statement-breakpoint

INSERT INTO `evidence` (`id`, `signal_id`, `initiative_id`, `created_at`) VALUES
  ('ev-deal-transfer', 'sig-deal-transfer', 'instant-ai-answer', 1796094000000),
  ('ev-inquiry-policy-search', 'sig-inquiry-policy-search', 'instant-ai-answer', 1796094000000),
  ('ev-usage-transfer-rate', 'sig-usage-transfer-rate', 'instant-ai-answer', 1796180400000),
  ('ev-interview-handoff', 'sig-interview-handoff', 'transfer-handoff-memo', 1796094000000),
  ('ev-usage-repeat-explain', 'sig-usage-repeat-explain', 'transfer-handoff-memo', 1796094000000);
--> statement-breakpoint

-- RICE: 120 × 3 × 0.8 ÷ 0.6 = 480 (the landing page's OPP-042), 120 × 3 × 0.8 ÷ 2 = 144,
-- 120 × 2 × 0.5 ÷ 1 = 120, and 100 × 3 × 0.5 ÷ 0.5 = 300 (OPP-043).
INSERT INTO `initiative_candidates` (
  `id`, `initiative_id`, `approach`,
  `title_ja`, `title_en`, `summary_ja`, `summary_en`,
  `reach`, `impact`, `confidence`, `effort`,
  `nav_entries`, `concepts`, `settings`, `operations`,
  `reuses_ja`, `reuses_en`
) VALUES
  (
    'instant-ai-answer-extend', 'instant-ai-answer', 'extend',
    '答えを、いまの通話画面に出す',
    'Show the answer in the call screen we already have',
    '通話中の保険金の請求と約款から、通話画面の中に答えを出す。否認された請求と係争中の請求には AI が答えず、専門の担当に回す',
    'Answer from the claim and the policy inside the call screen during the call. The AI does not answer on denied or disputed claims, which go to a specialist',
    120, 3, 0.8, 0.6,
    5, 12, 9, 2,
    '通話画面と、通話・保険金請求・転送のオブジェクト', 'The call screen, and the call, claim and transfer objects'
  ),
  (
    'instant-ai-answer-add', 'instant-ai-answer', 'add',
    '答え専用の画面を新しく作る',
    'Build a new screen just for answers',
    '保険金の質問に答えるための画面と、専門の担当のテーブルを新しく作る',
    'Build a new screen for answering claim questions, with a new table of specialists',
    120, 3, 0.8, 2,
    6, 14, 12, 4,
    NULL, NULL
  ),
  (
    'instant-ai-answer-replace', 'instant-ai-answer', 'replace',
    '約款の検索画面を、通話画面の答えに置き換える',
    'Replace the policy search screen with answers in the call screen',
    '約款の検索画面をなくし、検索と答えを通話画面にまとめる',
    'Remove the policy search screen and bring search and answers into the call screen',
    120, 2, 0.5, 1,
    4, 12, 9, 3,
    '約款の検索画面', 'The policy search screen'
  ),
  (
    'transfer-handoff-memo-extend', 'transfer-handoff-memo', 'extend',
    '転送に引き継ぎメモを付ける',
    'Attach a handoff memo to each transfer',
    '転送するときに、それまでの発話から要点をまとめたメモを付け、転送先の通話画面に出す',
    'When a call is transferred, attach a memo that sums up the conversation so far and show it in the receiving call screen',
    100, 3, 0.5, 0.5,
    5, 12, 9, 4,
    '転送と発話のオブジェクト', 'The transfer and turn objects'
  );
