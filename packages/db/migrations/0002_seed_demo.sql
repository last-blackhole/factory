-- Demo data for the signals screen and the Decision room (docs/design/physical-design.md section 8).
-- Everything here is fictional, in Japanese (_ja) and English (_en). No real customer's words.
-- Do not edit after it is applied: add a new `NNNN_seed_*.sql` migration instead.
-- No decisions are seeded, so every initiative is `proposed` or `in_review`.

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
    'invoice-approval',
    '請求の承認', 'Invoice approval',
    '請求を 1 件承認するのに、画面を行き来して 7 回操作している',
    'Approving a single invoice takes 7 operations across several screens',
    'in_review',
    '経理担当者', 'Accounting staff',
    '届いた請求を承認する業務', 'Approving the invoices that arrive',
    '請求の詳細から離れずに、承認まで終えられる', 'Finish the approval without leaving the invoice detail',
    '請求処理にかかる時間を減らす', 'Reduce the time spent on invoice processing',
    '請求 1 件あたりの承認の操作を 7 回から 3 回以下にする', 'Cut the operations to approve one invoice from 7 to 3 or fewer',
    'invoice_approved', '承認までの操作回数の中央値が 3 回以下', 'Median operations to approve is 3 or fewer',
    5, 12, 9, 7,
    1796094000000
  ),
  (
    'csv-encoding',
    'CSV 出力の文字化け', 'Garbled characters in CSV export',
    '出力した CSV を表計算ソフトで開くと、文字が化ける',
    'Opening an exported CSV in a spreadsheet shows garbled characters',
    'proposed',
    '経営企画の担当者', 'Business planning staff',
    '請求データを CSV で出力して集計する業務', 'Exporting invoice data as CSV and totaling it',
    '出力した CSV を、開き直さずにそのまま集計できる', 'Use an exported CSV for totals as it is, without reopening it',
    NULL, NULL, NULL, NULL,
    'csv_exported', '同じ人が 10 分以内に出力をやり直す割合が 1 割以下', 'No more than 10% of people re-export within 10 minutes',
    5, 12, 9, 7,
    1796094000000
  ),
  (
    'bulk-approval',
    '一括承認', 'Bulk approval',
    '承認が必要な請求が月末に集中し、1 件ずつ承認しきれない',
    'Invoices needing approval pile up at month end and cannot be approved one by one',
    'proposed',
    '経理部長', 'Head of accounting',
    '月末に溜まった請求を承認する業務', 'Approving the invoices that pile up at month end',
    '条件の合う請求を、まとめて承認できる', 'Approve the invoices that match a rule in one go',
    '請求処理にかかる時間を減らす', 'Reduce the time spent on invoice processing',
    '月末の承認待ちの請求を、翌営業日までに 0 件にする', 'Have zero invoices waiting for approval by the next business day after month end',
    'invoice_bulk_approved', '月末の承認待ちが翌営業日に 0 件', 'Zero invoices waiting on the next business day after month end',
    5, 12, 9, 7,
    1796094000000
  );
--> statement-breakpoint

INSERT INTO `signals` (
  `id`, `kind`, `quote_ja`, `quote_en`, `source_location`, `source_position`, `fetched_at`
) VALUES
  (
    'sig-deal-approval', 'deal',
    '承認機能がないと、経理部長の決裁が取れない',
    'Without an approval feature, our head of accounting cannot sign off',
    'demo:deal-notes/0007', '¶3', 1795834800000
  ),
  (
    'sig-inquiry-approval-button', 'inquiry',
    '請求を承認するボタンが見つからない。詳細と権限の画面を行き来している',
    'I cannot find the button to approve an invoice. I keep switching between the detail and permissions screens',
    'demo:support/thread-2041', '#3', 1796094000000
  ),
  (
    'sig-inquiry-approval-history', 'inquiry',
    '承認の履歴を上長に見せたい。承認機能を足してほしい',
    'I want to show the approval history to my manager. Please add an approval feature',
    'demo:support/thread-2058', '#1', 1796007600000
  ),
  (
    'sig-interview-csv', 'interview',
    '出力した CSV を表計算ソフトで開くと、文字が化ける',
    'When I open an exported CSV in a spreadsheet, the characters are garbled',
    'demo:interview/2026-11-26-a', 't=12:00', 1795662000000
  ),
  (
    'sig-usage-csv', 'usage',
    'CSV を出力した人の 3 割が、直後に同じ出力をやり直している',
    '30% of the people who exported a CSV export the same data again right after',
    'demo:usage/csv-export-weekly', '2026-W48', 1796180400000
  ),
  (
    'sig-competitor-bulk', 'competitor',
    '競合が一括承認を出した',
    'A competitor released bulk approval',
    'demo:competitor-watch/0003', '#1', 1795921200000
  );
--> statement-breakpoint

INSERT INTO `evidence` (`id`, `signal_id`, `initiative_id`, `created_at`) VALUES
  ('ev-deal-approval', 'sig-deal-approval', 'invoice-approval', 1796094000000),
  ('ev-inquiry-approval-button', 'sig-inquiry-approval-button', 'invoice-approval', 1796094000000),
  ('ev-inquiry-approval-history', 'sig-inquiry-approval-history', 'invoice-approval', 1796094000000),
  ('ev-interview-csv', 'sig-interview-csv', 'csv-encoding', 1796094000000),
  ('ev-usage-csv', 'sig-usage-csv', 'csv-encoding', 1796094000000);
--> statement-breakpoint

INSERT INTO `initiative_candidates` (
  `id`, `initiative_id`, `approach`,
  `title_ja`, `title_en`, `summary_ja`, `summary_en`,
  `reach`, `impact`, `confidence`, `effort`,
  `nav_entries`, `concepts`, `settings`, `operations`,
  `reuses_ja`, `reuses_en`
) VALUES
  (
    'invoice-approval-extend', 'invoice-approval', 'extend',
    '請求詳細から承認まで完了できるようにする',
    'Let people finish the approval from the invoice detail',
    '請求の詳細画面に承認の操作を置き、権限の画面へ移らずに承認できるようにする',
    'Put the approval action on the invoice detail screen so nobody has to go to the permissions screen',
    120, 2, 0.8, 2,
    5, 12, 9, 2,
    '請求の詳細画面', 'The invoice detail screen'
  ),
  (
    'invoice-approval-add', 'invoice-approval', 'add',
    '承認機能を新しく作る',
    'Build a new approval feature',
    '承認専用の画面とフローを新しく作る',
    'Build a dedicated approval screen and flow',
    120, 2, 0.8, 6,
    6, 14, 12, 4,
    NULL, NULL
  ),
  (
    'invoice-approval-replace', 'invoice-approval', 'replace',
    '承認履歴の画面を請求詳細に統合する',
    'Merge the approval history screen into the invoice detail',
    '承認履歴の画面をなくし、請求の詳細に履歴と承認を集める',
    'Remove the approval history screen and bring history and approval into the invoice detail',
    120, 1, 0.5, 3,
    4, 12, 9, 3,
    '承認履歴の画面', 'The approval history screen'
  ),
  (
    'csv-encoding-extend', 'csv-encoding', 'extend',
    'CSV を表計算ソフトが読める文字コードで出力する',
    'Export CSV in an encoding that spreadsheets can read',
    '出力する CSV の文字コードを、表計算ソフトがそのまま読める形にする',
    'Change the encoding of the exported CSV to one that spreadsheets read as it is',
    120, 1, 0.8, 4,
    5, 12, 9, 7,
    '既存の CSV 出力', 'The existing CSV export'
  );
