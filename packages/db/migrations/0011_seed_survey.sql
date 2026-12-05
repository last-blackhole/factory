-- Demo data: a survey of Callwell's claims specialists, the sixth kind of voice (0010_survey_kind.sql).
-- Fictional, in Japanese (_ja) and English (_en).
-- Do not edit after it is applied: add a new `NNNN_seed_*.sql` migration instead.

INSERT INTO `signals` (
  `id`, `kind`, `quote_ja`, `quote_en`, `source_location`, `source_position`, `fetched_at`
) VALUES (
  'sig-survey-specialist-load', 'survey',
  '専門の担当の 6 割が、転送されてきた通話の経緯がわからないことを、いちばんの負担に挙げた',
  '6 in 10 claims specialists named not knowing what happened before a transfer as their biggest burden',
  'demo:survey/specialist-pulse-2026-11', 'Q3', 1795748400000
);
--> statement-breakpoint

INSERT INTO `evidence` (`id`, `signal_id`, `initiative_id`, `created_at`) VALUES
  ('ev-survey-specialist-load', 'sig-survey-specialist-load', 'transfer-handoff-memo', 1796094000000);
