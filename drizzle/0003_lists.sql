ALTER TABLE `lists` ADD `position` integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE `lists` ADD `deleted_at` integer;--> statement-breakpoint
-- Accounts from before this version get their first list, like every new account.
INSERT INTO `lists` (`id`, `owner_id`, `name`, `created_at`, `updated_at`)
SELECT lower(hex(randomblob(16))), `id`, 'Aufgaben', unixepoch() * 1000, unixepoch() * 1000
FROM `users`
WHERE `removed_at` IS NULL AND NOT EXISTS (SELECT 1 FROM `lists` WHERE `owner_id` = `users`.`id`);
