-- Edited by hand: the generator leaves out ON DELETE for added columns.
CREATE TABLE `list_groups` (
	`id` text PRIMARY KEY NOT NULL,
	`user_id` text NOT NULL,
	`name` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`collapsed` integer DEFAULT false NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `list_groups_user_id_idx` ON `list_groups` (`user_id`);--> statement-breakpoint
CREATE TABLE `sections` (
	`id` text PRIMARY KEY NOT NULL,
	`list_id` text NOT NULL,
	`name` text NOT NULL,
	`position` integer DEFAULT 0 NOT NULL,
	`created_at` integer NOT NULL,
	FOREIGN KEY (`list_id`) REFERENCES `lists`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `sections_list_id_idx` ON `sections` (`list_id`);--> statement-breakpoint
ALTER TABLE `list_members` ADD `group_id` text REFERENCES list_groups(id) ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX `list_members_group_id_idx` ON `list_members` (`group_id`);--> statement-breakpoint
ALTER TABLE `lists` ADD `group_id` text REFERENCES list_groups(id) ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX `lists_group_id_idx` ON `lists` (`group_id`);--> statement-breakpoint
ALTER TABLE `tasks` ADD `section_id` text REFERENCES sections(id) ON DELETE SET NULL;--> statement-breakpoint
CREATE INDEX `tasks_section_id_idx` ON `tasks` (`section_id`);