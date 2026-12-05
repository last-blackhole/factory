CREATE TABLE `factory_runs` (
	`session_id` text PRIMARY KEY NOT NULL,
	`decision_number` integer NOT NULL,
	`session_url` text NOT NULL,
	`started_at` integer NOT NULL,
	FOREIGN KEY (`decision_number`) REFERENCES `initiative_decisions`(`number`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `factory_runs_decision_number_idx` ON `factory_runs` (`decision_number`,`started_at`);