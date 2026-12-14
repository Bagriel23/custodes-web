CREATE TABLE `guild_companions` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`rank` text NOT NULL,
	PRIMARY KEY(`user_id`, `id`),
	FOREIGN KEY (`user_id`) REFERENCES `guild_characters`(`user_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `guild_vault_items` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`name` text NOT NULL,
	`quantity` integer NOT NULL,
	`note` text NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
--> statement-breakpoint
CREATE TABLE `guild_records` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`author_name` text NOT NULL,
	`character_id` text,
	`character_name` text,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`image_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `guild_records_image` ON `guild_records` (`image_id`);--> statement-breakpoint
CREATE INDEX `guild_records_recent` ON `guild_records` (`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `guild_records_kind` ON `guild_records` (`kind`,`created_at`,`id`);--> statement-breakpoint
CREATE INDEX `guild_records_owner` ON `guild_records` (`owner_id`,`created_at`,`id`);--> statement-breakpoint
CREATE TABLE `guild_tool_drafts` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`version` integer NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `guild_tool_drafts_owner` ON `guild_tool_drafts` (`owner_id`,`kind`,`updated_at`);--> statement-breakpoint
CREATE TABLE `guild_tool_reports` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`created_at` text NOT NULL
);
--> statement-breakpoint
CREATE INDEX `guild_tool_reports_owner` ON `guild_tool_reports` (`owner_id`,`created_at`);--> statement-breakpoint
ALTER TABLE `guild_characters` ADD `primary_id` text;--> statement-breakpoint
ALTER TABLE `guild_characters` ADD `active_id` text;--> statement-breakpoint
ALTER TABLE `guild_signups` ADD `character_id` text;