CREATE TABLE `decisions` (
	`id` text PRIMARY KEY NOT NULL,
	`decided_at` integer NOT NULL,
	`kind` text NOT NULL,
	`subject` text NOT NULL,
	`reason` text NOT NULL,
	`outcome_ref` text NOT NULL,
	`hypothesis_id` text,
	`decided_by` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `decisions_decided_at_idx` ON `decisions` (`decided_at`);--> statement-breakpoint
CREATE INDEX `decisions_hypothesis_id_idx` ON `decisions` (`hypothesis_id`);