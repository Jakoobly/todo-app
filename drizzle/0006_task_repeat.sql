ALTER TABLE `tasks` ADD `repeat` text;--> statement-breakpoint
ALTER TABLE `tasks` ADD `repeat_anchor` text;--> statement-breakpoint
-- Edited by hand: the generator leaves out ON DELETE for added columns.
ALTER TABLE `tasks` ADD `repeated_from_id` text REFERENCES tasks(id) ON DELETE SET NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `tasks_repeated_from_id_idx` ON `tasks` (`repeated_from_id`);