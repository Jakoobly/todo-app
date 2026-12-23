ALTER TABLE `tasks` ADD `status` text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE `tasks` ADD `completed_at` integer;