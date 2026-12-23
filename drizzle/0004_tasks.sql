PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_tasks` (
	`id` text PRIMARY KEY NOT NULL,
	`list_id` text NOT NULL,
	`title` text NOT NULL,
	`notes` text DEFAULT '' NOT NULL,
	`priority` text DEFAULT 'none' NOT NULL,
	`place` text DEFAULT '' NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`due_date` text,
	`due_time` text,
	`due_time_zone` text,
	`due_end_date` text,
	`due_end_time` text,
	`deleted_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "tasks_due_complete" CHECK(("__new_tasks"."due_date" is null and "__new_tasks"."due_time" is null and "__new_tasks"."due_time_zone" is null) or ("__new_tasks"."due_date" is not null and "__new_tasks"."due_time_zone" is not null)),
	CONSTRAINT "tasks_period_complete" CHECK(("__new_tasks"."due_end_date" is null and "__new_tasks"."due_end_time" is null) or ("__new_tasks"."due_end_date" is not null and "__new_tasks"."due_end_time" is not null and "__new_tasks"."due_time" is not null))
);
--> statement-breakpoint
-- Edited by hand: the new columns do not exist in the old table and start with their defaults.
INSERT INTO `__new_tasks`("id", "list_id", "title", "due_date", "due_time", "due_time_zone", "created_at", "updated_at") SELECT "id", "list_id", "title", "due_date", "due_time", "due_time_zone", "created_at", "updated_at" FROM `tasks`;--> statement-breakpoint
DROP TABLE `tasks`;--> statement-breakpoint
ALTER TABLE `__new_tasks` RENAME TO `tasks`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `tasks_list_id_idx` ON `tasks` (`list_id`);