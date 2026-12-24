-- Edited by hand: the generator leaves out ON DELETE for added columns.
ALTER TABLE `tasks` ADD `assignee_id` text REFERENCES users(id) ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX `tasks_assignee_id_idx` ON `tasks` (`assignee_id`);