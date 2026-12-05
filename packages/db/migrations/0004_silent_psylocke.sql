CREATE TABLE `decision_results` (
	`id` text PRIMARY KEY NOT NULL,
	`decision_number` integer NOT NULL,
	`workspace` text NOT NULL,
	`outcome` text NOT NULL,
	`pull_requests` text DEFAULT '[]' NOT NULL,
	`evidence` text DEFAULT '[]' NOT NULL,
	`snapshots` text DEFAULT '[]' NOT NULL,
	`metrics` text DEFAULT '[]' NOT NULL,
	`cost_usd` real,
	`abandoned_reason` text,
	`reported_at` integer NOT NULL,
	FOREIGN KEY (`decision_number`) REFERENCES `initiative_decisions`(`number`) ON UPDATE no action ON DELETE no action,
	CONSTRAINT "decision_results_outcome_check" CHECK("decision_results"."outcome" IN ('completed', 'abandoned')),
	CONSTRAINT "decision_results_cost_check" CHECK("decision_results"."cost_usd" >= 0),
	CONSTRAINT "decision_results_abandoned_check" CHECK(("decision_results"."outcome" = 'abandoned') = ("decision_results"."abandoned_reason" IS NOT NULL)
        AND ("decision_results"."abandoned_reason" IS NULL OR length(trim("decision_results"."abandoned_reason")) > 0)),
	CONSTRAINT "decision_results_not_blank_check" CHECK(length(trim("decision_results"."workspace")) > 0)
);
--> statement-breakpoint
CREATE INDEX `decision_results_decision_number_idx` ON `decision_results` (`decision_number`);--> statement-breakpoint
CREATE TABLE `mcp_api_keys` (
	`key_hash` text PRIMARY KEY NOT NULL,
	`workspace` text NOT NULL,
	`created_at` integer NOT NULL,
	CONSTRAINT "mcp_api_keys_not_blank_check" CHECK(length(trim("mcp_api_keys"."workspace")) > 0)
);
