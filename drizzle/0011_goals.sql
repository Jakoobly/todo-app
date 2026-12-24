-- Edited by hand: the generator leaves out ON DELETE for added columns.
ALTER TABLE `tasks` ADD `parent_id` text REFERENCES tasks(id) ON DELETE cascade;--> statement-breakpoint
ALTER TABLE `tasks` ADD `level` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX `tasks_parent_id_idx` ON `tasks` (`parent_id`);