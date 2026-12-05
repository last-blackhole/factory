-- Demo data: one Callwell initiative that is already agreed, so the Decision room, the list and the
-- ledger show an agreed initiative with its decision and prompt before anyone decides in the demo
-- (docs/design/physical-design.md section 8). Fictional, in Japanese (_ja) and English (_en).
-- Do not edit after it is applied: add a new `NNNN_seed_*.sql` migration instead.
-- The demo reset keeps this decision (apps/api/src/demo/handlers.ts).

INSERT INTO `initiatives` (
  `id`, `title_ja`, `title_en`, `problem_ja`, `problem_en`, `status`,
  `user_story_persona_ja`, `user_story_persona_en`,
  `user_story_job_ja`, `user_story_job_en`,
  `user_story_change_ja`, `user_story_change_en`,
  `objective_ja`, `objective_en`, `key_result_ja`, `key_result_en`,
  `measure_event`, `measure_threshold_ja`, `measure_threshold_en`,
  `baseline_nav_entries`, `baseline_concepts`, `baseline_settings`, `baseline_operations`,
  `created_at`
) VALUES (
  'claim-status-lookup',
  '請求の状況をその場で見る', 'Claim status on the spot',
  '加入者に請求の進み具合を聞かれると、通話を保留にして、請求のシステムを別に開いて調べている',
  'When a policyholder asks how their claim is going, the operator puts the call on hold and opens the claims system separately to look it up',
  'agreed',
  'コールセンターのオペレーター', 'Call center operator',
  '請求の進み具合を加入者に伝える業務', 'Telling policyholders how their claim is going',
  '通話を保留にせずに、通話画面のまま請求の状況を答えられる', 'Answer with the claim status from the call screen, without putting the call on hold',
  '保険会社への売上を伸ばす', 'Grow insurer revenue',
  '売上継続率(NRR)を 108% から 120% にする', 'Raise net revenue retention from 108% to 120%',
  'claim_status_viewed_in_call', '請求の状況の質問で、保留になる通話の割合が 10% 以下', 'No more than 10% of claim status calls are put on hold',
  5, 12, 9, 7,
  1795136400000
);
--> statement-breakpoint

INSERT INTO `signals` (
  `id`, `kind`, `quote_ja`, `quote_en`, `source_location`, `source_position`, `fetched_at`
) VALUES
  (
    'sig-inquiry-claim-hold', 'inquiry',
    '請求がいまどうなっているか聞かれるたびに、保留にして請求のシステムを開いている',
    'Every time someone asks where their claim is, I put them on hold and open the claims system',
    'demo:support/thread-2984', '#1', 1795136400000
  ),
  (
    'sig-usage-claim-hold', 'usage',
    '請求の状況の質問で、通話の 31% が平均 90 秒の保留になっている',
    '31% of claim status calls go on hold, for 90 seconds on average',
    'demo:usage/hold-time-weekly', '2026-W47', 1795136400000
  );
--> statement-breakpoint

INSERT INTO `evidence` (`id`, `signal_id`, `initiative_id`, `created_at`) VALUES
  ('ev-inquiry-claim-hold', 'sig-inquiry-claim-hold', 'claim-status-lookup', 1795136400000),
  ('ev-usage-claim-hold', 'sig-usage-claim-hold', 'claim-status-lookup', 1795136400000);
--> statement-breakpoint

-- RICE: 100 × 2 × 0.8 ÷ 0.5 = 320 and 100 × 2 × 0.8 ÷ 2 = 80.
INSERT INTO `initiative_candidates` (
  `id`, `initiative_id`, `approach`,
  `title_ja`, `title_en`, `summary_ja`, `summary_en`,
  `reach`, `impact`, `confidence`, `effort`,
  `nav_entries`, `concepts`, `settings`, `operations`,
  `reuses_ja`, `reuses_en`
) VALUES
  (
    'claim-status-lookup-extend', 'claim-status-lookup', 'extend',
    '通話画面に請求の状況を出す',
    'Show the claim status in the call screen',
    '通話中の加入者の請求を探し、進み具合と次の手順を通話画面の横に出す',
    'Find the caller''s claim and show its progress and next step beside the call screen',
    100, 2, 0.8, 0.5,
    5, 12, 9, 3,
    '通話画面と、通話・保険金請求のオブジェクト', 'The call screen, and the call and claim objects'
  ),
  (
    'claim-status-lookup-add', 'claim-status-lookup', 'add',
    '請求の状況を調べる画面を新しく作る',
    'Build a new screen for looking up claims',
    '請求の番号や加入者の名前で検索して、請求の状況を見る画面を新しく作る',
    'Build a new screen that finds a claim by its number or the policyholder''s name and shows its status',
    100, 2, 0.8, 2,
    6, 13, 10, 4,
    NULL, NULL
  );
--> statement-breakpoint

-- The decision takes the next free number: above every number used so far, deleted ones included
-- (migration 0005). The prompt is what `buildPrompt` makes for it in Japanese, with `{{id}}` where
-- the decision's id goes.
INSERT INTO `initiative_decisions` (
  `number`, `initiative_id`, `candidate_id`, `conclusion`, `reason`,
  `scheduled_on`, `judged_on`, `decided_by`, `decided_at`, `prompt`
)
SELECT
  `n`, 'claim-status-lookup', 'claim-status-lookup-extend', 'reuse',
  '保留が平均 90 秒からなくなり、いまある通話画面と請求のオブジェクトだけで作れる',
  '2026-12-11', '2027-01-08', 'taiki', 1795759200000,
  replace('# [{{id}}] 通話画面に請求の状況を出す

## 決定
- 結論: 既存を活かす(入れ方: 既存を広げる)
- 理由: 保留が平均 90 秒からなくなり、いまある通話画面と請求のオブジェクトだけで作れる
- 合意した日程: 2026-12-11
- 成果を判定する日: 2027-01-08

## 誰の、どの行動を変えるか
- 誰の: コールセンターのオペレーター
- どの業務: 請求の進み具合を加入者に伝える業務
- どう変わるか: 通話を保留にせずに、通話画面のまま請求の状況を答えられる

## 根拠
- 「請求がいまどうなっているか聞かれるたびに、保留にして請求のシステムを開いている」(問い合わせ、demo:support/thread-2984 #1、2026-11-20 取得)
- 「請求の状況の質問で、通話の 31% が平均 90 秒の保留になっている」(利用データ、demo:usage/hold-time-weekly 2026-W47、2026-11-20 取得)

## 測り方
- 行動イベント: claim_status_viewed_in_call
- 成功の閾値: 請求の状況の質問で、保留になる通話の割合が 10% 以下

## つながる目標
- Objective: 保険会社への売上を伸ばす
- Key Result: 売上継続率(NRR)を 108% から 120% にする

## 製品への影響
- 再利用する既存のもの: 通話画面と、通話・保険金請求のオブジェクト
- ナビの入口 5 → 5、概念 12 → 12、設定 9 → 9、操作 7 → 3

## 比べた案(決めた時点の RICE)
- [選んだ案] 通話画面に請求の状況を出す(既存を広げる): 320.0
- 請求の状況を調べる画面を新しく作る(別に足す): 80.0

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
