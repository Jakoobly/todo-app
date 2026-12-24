CREATE TABLE `events` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`list_id` text NOT NULL,
	`from_list_id` text,
	`task_id` text,
	`task_title` text,
	`actor_id` text,
	`kind` text NOT NULL,
	`changes` text NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`actor_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `events_list_id_idx` ON `events` (`list_id`);--> statement-breakpoint
CREATE INDEX `events_from_list_id_idx` ON `events` (`from_list_id`);--> statement-breakpoint
CREATE INDEX `events_task_id_idx` ON `events` (`task_id`);--> statement-breakpoint
CREATE INDEX `events_actor_id_idx` ON `events` (`actor_id`);--> statement-breakpoint
ALTER TABLE `lists` ADD `shared_since` integer;--> statement-breakpoint
-- Lists that are already shared.
UPDATE `lists` SET `shared_since` = (SELECT min(`created_at`) FROM `list_members` WHERE `list_id` = `lists`.`id`);--> statement-breakpoint
-- Entries are final. Only deleting an account may take the name out.
CREATE TRIGGER `events_are_final` BEFORE UPDATE ON `events`
WHEN NEW.`actor_id` IS NOT NULL
	OR NEW.`id` IS NOT OLD.`id`
	OR NEW.`list_id` IS NOT OLD.`list_id`
	OR NEW.`from_list_id` IS NOT OLD.`from_list_id`
	OR NEW.`task_id` IS NOT OLD.`task_id`
	OR NEW.`task_title` IS NOT OLD.`task_title`
	OR NEW.`kind` IS NOT OLD.`kind`
	OR NEW.`changes` IS NOT OLD.`changes`
	OR NEW.`created_at` IS NOT OLD.`created_at`
BEGIN
	SELECT RAISE(ABORT, 'history entries cannot be changed');
END;--> statement-breakpoint
-- They only disappear together with their list or task.
CREATE TRIGGER `events_stay` BEFORE DELETE ON `events`
WHEN EXISTS (SELECT 1 FROM `lists` WHERE `id` = OLD.`list_id`)
	AND (OLD.`task_id` IS NULL OR EXISTS (SELECT 1 FROM `tasks` WHERE `id` = OLD.`task_id`))
BEGIN
	SELECT RAISE(ABORT, 'history entries cannot be deleted');
END;
