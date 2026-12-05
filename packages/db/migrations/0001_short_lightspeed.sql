CREATE TABLE `evidence` (
	`id` text PRIMARY KEY NOT NULL,
	`signal_id` text NOT NULL,
	`initiative_id` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`signal_id`) REFERENCES `signals`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`initiative_id`) REFERENCES `initiatives`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `evidence_signal_initiative_unq` ON `evidence` (`signal_id`,`initiative_id`);--> statement-breakpoint
CREATE INDEX `evidence_initiative_id_idx` ON `evidence` (`initiative_id`);--> statement-breakpoint
CREATE TABLE `initiative_candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`initiative_id` text NOT NULL,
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
	FOREIGN KEY (`initiative_id`) REFERENCES `initiatives`(`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "initiative_candidates_approach_check" CHECK("initiative_candidates"."approach" IN ('extend', 'replace', 'add')),
	CONSTRAINT "initiative_candidates_rice_check" CHECK("initiative_candidates"."reach" >= 0 AND "initiative_candidates"."impact" IN (0.25, 0.5, 1, 2, 3)
        AND "initiative_candidates"."confidence" > 0 AND "initiative_candidates"."confidence" <= 1 AND "initiative_candidates"."effort" > 0),
	CONSTRAINT "initiative_candidates_counts_check" CHECK("initiative_candidates"."nav_entries" >= 0 AND "initiative_candidates"."concepts" >= 0
        AND "initiative_candidates"."settings" >= 0 AND "initiative_candidates"."operations" >= 0),
	CONSTRAINT "initiative_candidates_not_blank_check" CHECK(length(trim("initiative_candidates"."title_ja")) > 0
        AND length(trim("initiative_candidates"."title_en")) > 0
        AND length(trim("initiative_candidates"."summary_ja")) > 0
        AND length(trim("initiative_candidates"."summary_en")) > 0
        AND length(trim("initiative_candidates"."reuses_ja")) > 0
        AND length(trim("initiative_candidates"."reuses_en")) > 0),
	CONSTRAINT "initiative_candidates_reuses_check" CHECK(("initiative_candidates"."reuses_ja" IS NULL) = ("initiative_candidates"."reuses_en" IS NULL))
);
--> statement-breakpoint
CREATE UNIQUE INDEX `initiative_candidates_initiative_id_unq` ON `initiative_candidates` (`initiative_id`,`id`);--> statement-breakpoint
CREATE TABLE `initiative_decisions` (
	`number` integer PRIMARY KEY NOT NULL,
	`initiative_id` text NOT NULL,
	`candidate_id` text,
	`conclusion` text NOT NULL,
	`reason` text NOT NULL,
	`scheduled_on` text,
	`judged_on` text,
	`decided_by` text NOT NULL,
	`decided_at` integer NOT NULL,
	`prompt` text,
	FOREIGN KEY (`initiative_id`) REFERENCES `initiatives`(`id`) ON UPDATE no action ON DELETE no action,
	FOREIGN KEY (`initiative_id`,`candidate_id`) REFERENCES `initiative_candidates`(`initiative_id`,`id`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "initiative_decisions_conclusion_check" CHECK("initiative_decisions"."conclusion" IN ('build', 'reuse', 'merge', 'trial', 'dont_build')),
	CONSTRAINT "initiative_decisions_dont_build_check" CHECK(("initiative_decisions"."conclusion" = 'dont_build') = ("initiative_decisions"."candidate_id" IS NULL)
        AND ("initiative_decisions"."conclusion" = 'dont_build') = ("initiative_decisions"."scheduled_on" IS NULL)
        AND ("initiative_decisions"."conclusion" = 'dont_build') = ("initiative_decisions"."judged_on" IS NULL)),
	CONSTRAINT "initiative_decisions_prompt_check" CHECK("initiative_decisions"."conclusion" = 'dont_build' OR "initiative_decisions"."prompt" IS NOT NULL),
	CONSTRAINT "initiative_decisions_dates_check" CHECK("initiative_decisions"."scheduled_on" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
        AND "initiative_decisions"."judged_on" GLOB '[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9]'
        AND "initiative_decisions"."judged_on" >= "initiative_decisions"."scheduled_on"),
	CONSTRAINT "initiative_decisions_not_blank_check" CHECK(length(trim("initiative_decisions"."reason")) > 0 AND length(trim("initiative_decisions"."decided_by")) > 0
        AND length(trim("initiative_decisions"."prompt")) > 0)
);
--> statement-breakpoint
CREATE INDEX `initiative_decisions_initiative_id_idx` ON `initiative_decisions` (`initiative_id`,`number`);--> statement-breakpoint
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
	CONSTRAINT "initiatives_status_check" CHECK("initiatives"."status" IN ('proposed', 'in_review', 'agreed', 're_review')),
	CONSTRAINT "initiatives_user_story_check" CHECK(("initiatives"."user_story_persona_ja" IS NULL) = ("initiatives"."user_story_persona_en" IS NULL)
        AND ("initiatives"."user_story_persona_ja" IS NULL) = ("initiatives"."user_story_job_ja" IS NULL)
        AND ("initiatives"."user_story_persona_ja" IS NULL) = ("initiatives"."user_story_job_en" IS NULL)
        AND ("initiatives"."user_story_persona_ja" IS NULL) = ("initiatives"."user_story_change_ja" IS NULL)
        AND ("initiatives"."user_story_persona_ja" IS NULL) = ("initiatives"."user_story_change_en" IS NULL)),
	CONSTRAINT "initiatives_alignment_check" CHECK(("initiatives"."objective_ja" IS NULL) = ("initiatives"."objective_en" IS NULL)
        AND ("initiatives"."key_result_ja" IS NULL) = ("initiatives"."key_result_en" IS NULL)
        AND ("initiatives"."key_result_ja" IS NULL OR "initiatives"."objective_ja" IS NOT NULL)),
	CONSTRAINT "initiatives_measure_check" CHECK(("initiatives"."measure_event" IS NULL) = ("initiatives"."measure_threshold_ja" IS NULL)
        AND ("initiatives"."measure_event" IS NULL) = ("initiatives"."measure_threshold_en" IS NULL)),
	CONSTRAINT "initiatives_baseline_check" CHECK("initiatives"."baseline_nav_entries" >= 0 AND "initiatives"."baseline_concepts" >= 0
        AND "initiatives"."baseline_settings" >= 0 AND "initiatives"."baseline_operations" >= 0),
	CONSTRAINT "initiatives_not_blank_check" CHECK(length(trim("initiatives"."title_ja")) > 0
        AND length(trim("initiatives"."title_en")) > 0
        AND length(trim("initiatives"."problem_ja")) > 0
        AND length(trim("initiatives"."problem_en")) > 0
        AND length(trim("initiatives"."user_story_persona_ja")) > 0
        AND length(trim("initiatives"."user_story_persona_en")) > 0
        AND length(trim("initiatives"."user_story_job_ja")) > 0
        AND length(trim("initiatives"."user_story_job_en")) > 0
        AND length(trim("initiatives"."user_story_change_ja")) > 0
        AND length(trim("initiatives"."user_story_change_en")) > 0
        AND length(trim("initiatives"."objective_ja")) > 0
        AND length(trim("initiatives"."objective_en")) > 0
        AND length(trim("initiatives"."key_result_ja")) > 0
        AND length(trim("initiatives"."key_result_en")) > 0
        AND length(trim("initiatives"."measure_event")) > 0
        AND length(trim("initiatives"."measure_threshold_ja")) > 0
        AND length(trim("initiatives"."measure_threshold_en")) > 0)
);
--> statement-breakpoint
CREATE TABLE `signals` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`quote_ja` text NOT NULL,
	`quote_en` text NOT NULL,
	`source_location` text NOT NULL,
	`source_position` text NOT NULL,
	`fetched_at` integer NOT NULL,
	CONSTRAINT "signals_kind_check" CHECK("signals"."kind" IN ('deal', 'interview', 'inquiry', 'usage', 'competitor')),
	CONSTRAINT "signals_not_blank_check" CHECK(length(trim("signals"."quote_ja")) > 0
        AND length(trim("signals"."quote_en")) > 0
        AND length(trim("signals"."source_location")) > 0
        AND length(trim("signals"."source_position")) > 0)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `signals_source_unq` ON `signals` (`kind`,`source_location`,`source_position`);--> statement-breakpoint
CREATE INDEX `signals_fetched_at_idx` ON `signals` (`fetched_at`);