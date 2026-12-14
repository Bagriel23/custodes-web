CREATE TABLE `guild_master_roles` (
	`user_id` text PRIMARY KEY NOT NULL,
	`entry_id` text NOT NULL,
	`name` text NOT NULL,
	`role` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guild_master_roles_entry_id_unique` ON `guild_master_roles` (`entry_id`);--> statement-breakpoint
CREATE INDEX `guild_master_roles_by_role` ON `guild_master_roles` (`role`);--> statement-breakpoint
CREATE TABLE `guild_mission_candidates` (
	`id` text PRIMARY KEY NOT NULL,
	`mission_id` text NOT NULL,
	`user_id` text NOT NULL,
	`character_id` text NOT NULL,
	`name` text NOT NULL,
	`rank` text NOT NULL,
	`selected` integer DEFAULT 0 NOT NULL,
	`attended` integer DEFAULT 0 NOT NULL,
	FOREIGN KEY (`mission_id`) REFERENCES `guild_missions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `guild_mission_one_candidate` ON `guild_mission_candidates` (`mission_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `guild_mission_candidates_user` ON `guild_mission_candidates` (`user_id`);--> statement-breakpoint
CREATE TABLE `guild_mission_rewards` (
	`mission_id` text NOT NULL,
	`user_id` text NOT NULL,
	`character_id` text NOT NULL,
	`character_name` text NOT NULL,
	`mission_title` text NOT NULL,
	`amount` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`mission_id`, `user_id`),
	FOREIGN KEY (`mission_id`) REFERENCES `guild_missions`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guild_mission_rewards_character` ON `guild_mission_rewards` (`user_id`,`character_id`);--> statement-breakpoint
CREATE TABLE `guild_missions` (
	`id` text PRIMARY KEY NOT NULL,
	`owner_id` text NOT NULL,
	`title` text NOT NULL,
	`rank` text NOT NULL,
	`minimum` integer NOT NULL,
	`capacity` integer NOT NULL,
	`brooch` text NOT NULL,
	`schedule` text NOT NULL,
	`master_name` text NOT NULL,
	`patron` text NOT NULL,
	`signed_note` text NOT NULL,
	`location` text NOT NULL,
	`kind` text NOT NULL,
	`tags` text NOT NULL,
	`summary` text NOT NULL,
	`brief` text NOT NULL,
	`stage` text DEFAULT 'open' NOT NULL,
	`version` integer DEFAULT 1 NOT NULL,
	`operation` text,
	`reward_po` integer,
	`close_note` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL
);
--> statement-breakpoint
CREATE INDEX `guild_missions_created` ON `guild_missions` (`created_at`);--> statement-breakpoint
CREATE INDEX `guild_missions_owner` ON `guild_missions` (`owner_id`);--> statement-breakpoint
CREATE TABLE `guild_gold_transfers` (
	`owner_id` text NOT NULL,
	`id` text NOT NULL,
	`from_id` text NOT NULL,
	`to_id` text NOT NULL,
	`from_name` text NOT NULL,
	`to_name` text NOT NULL,
	`amount` integer NOT NULL,
	`created_at` integer NOT NULL,
	PRIMARY KEY(`owner_id`, `id`),
	CONSTRAINT "guild_gold_positive" CHECK("guild_gold_transfers"."amount" > 0),
	CONSTRAINT "guild_gold_distinct" CHECK("guild_gold_transfers"."from_id" <> "guild_gold_transfers"."to_id")
);
--> statement-breakpoint
CREATE INDEX `guild_gold_from` ON `guild_gold_transfers` (`owner_id`,`from_id`);--> statement-breakpoint
CREATE INDEX `guild_gold_to` ON `guild_gold_transfers` (`owner_id`,`to_id`);--> statement-breakpoint
CREATE INDEX `guild_gold_history` ON `guild_gold_transfers` (`owner_id`,`created_at`,`id`);