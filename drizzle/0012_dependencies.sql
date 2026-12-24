CREATE TABLE `task_dependencies` (
	`task_id` text NOT NULL,
	`after_id` text NOT NULL,
	PRIMARY KEY(`task_id`, `after_id`),
	FOREIGN KEY (`task_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`after_id`) REFERENCES `tasks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `task_dependencies_after_id_idx` ON `task_dependencies` (`after_id`);