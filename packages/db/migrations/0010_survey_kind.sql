-- D1 runs a migration in one transaction and ignores foreign_keys=OFF there. Deferring the checks
-- to the commit lets evidence keep pointing at `signals` while the table is rebuilt.
PRAGMA defer_foreign_keys = on;--> statement-breakpoint
CREATE TABLE `__new_signals` (
	`id` text PRIMARY KEY NOT NULL,
	`kind` text NOT NULL,
	`quote_ja` text NOT NULL,
	`quote_en` text NOT NULL,
	`source_location` text NOT NULL,
	`source_position` text NOT NULL,
	`fetched_at` integer NOT NULL,
	CONSTRAINT "signals_kind_check" CHECK("kind" IN ('deal', 'interview', 'inquiry', 'usage', 'competitor', 'survey')),
	CONSTRAINT "signals_not_blank_check" CHECK(length(trim("quote_ja")) > 0
        AND length(trim("quote_en")) > 0
        AND length(trim("source_location")) > 0
        AND length(trim("source_position")) > 0)
);
--> statement-breakpoint
INSERT INTO `__new_signals`("id", "kind", "quote_ja", "quote_en", "source_location", "source_position", "fetched_at") SELECT "id", "kind", "quote_ja", "quote_en", "source_location", "source_position", "fetched_at" FROM `signals`;--> statement-breakpoint
DROP TABLE `signals`;--> statement-breakpoint
ALTER TABLE `__new_signals` RENAME TO `signals`;--> statement-breakpoint
PRAGMA defer_foreign_keys = off;--> statement-breakpoint
CREATE UNIQUE INDEX `signals_source_unq` ON `signals` (`kind`,`source_location`,`source_position`);--> statement-breakpoint
CREATE INDEX `signals_fetched_at_idx` ON `signals` (`fetched_at`);