-- IF NOT EXISTS: the shared preview D1 already has this table from an earlier 0007 of this branch.
CREATE TABLE IF NOT EXISTS `behavior_events` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`actor` text NOT NULL,
	`session_id` text NOT NULL,
	`occurred_at` integer NOT NULL,
	CONSTRAINT "behavior_events_actor_check" CHECK("behavior_events"."actor" IN ('simulated', 'real')),
	CONSTRAINT "behavior_events_not_blank_check" CHECK(length(trim("behavior_events"."name")) > 0)
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS `behavior_events_name_occurred_at_idx` ON `behavior_events` (`name`,`occurred_at`);