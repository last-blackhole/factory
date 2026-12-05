-- Demo data: proofread the Japanese of the demo voices and initiative titles seeded by
-- 0006_seed_callwell.sql, 0009_seed_agreed.sql and 0011_seed_survey.sql. Only the _ja columns change.
-- Do not edit after it is applied: add a new `NNNN_seed_*.sql` migration instead.

UPDATE `initiatives` SET `title_ja` = 'AI がその場で回答' WHERE `id` = 'instant-ai-answer';
--> statement-breakpoint
UPDATE `initiatives` SET `title_ja` = '請求状況をその場で確認' WHERE `id` = 'claim-status-lookup';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '転送を半減できないなら、導入は決められない。12 件の商談で同じ条件が挙がっている' WHERE `id` = 'sig-deal-transfer';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '保険金について聞かれるたびに、通話画面と約款の検索を行き来している。答えを探すあいだ、加入者を待たせてしまう' WHERE `id` = 'sig-inquiry-policy-search';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '通話の 38% が、専門担当者への転送で終わっている' WHERE `id` = 'sig-usage-transfer-rate';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '転送のたびに、お客さまに最初から説明し直してもらっている' WHERE `id` = 'sig-interview-handoff';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '転送された通話の 40% で、加入者が同じ説明を繰り返している' WHERE `id` = 'sig-usage-repeat-explain';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '競合が、通話後の記録を自動で作成する機能をリリースした' WHERE `id` = 'sig-competitor-call-notes';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '専門担当者の 6 割が、転送されてきた通話の経緯がわからないことを最大の負担に挙げた' WHERE `id` = 'sig-survey-specialist-load';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '請求の進み具合を聞かれるたびに、通話を保留にして請求システムを開いている' WHERE `id` = 'sig-inquiry-claim-hold';
--> statement-breakpoint
UPDATE `signals` SET `quote_ja` = '請求状況の問い合わせでは、通話の 31% で平均 90 秒の保留が発生している' WHERE `id` = 'sig-usage-claim-hold';
