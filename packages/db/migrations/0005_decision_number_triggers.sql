-- A decision number (`LB-<number>`) must never come to mean another decision. The database keeps
-- that itself, so it also holds for a Worker that predates the rule: previews of several pull
-- requests share one database, and a rollback runs old code against it.

-- Every deleted decision raises the high-water mark to its number.
CREATE TRIGGER `initiative_decisions_keep_high_water`
AFTER DELETE ON `initiative_decisions`
BEGIN
	INSERT INTO `decision_number_high_water` (`id`, `last`) VALUES (1, OLD.`number`)
	ON CONFLICT (`id`) DO UPDATE SET `last` = max(`last`, excluded.`last`);
END;
--> statement-breakpoint
-- A decision cannot take a number at or below the mark.
CREATE TRIGGER `initiative_decisions_refuse_used_number`
BEFORE INSERT ON `initiative_decisions`
WHEN NEW.`number` <= coalesce((SELECT max(`last`) FROM `decision_number_high_water`), 0)
BEGIN
	SELECT RAISE(ABORT, 'decision number already used');
END;
