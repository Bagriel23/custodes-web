CREATE TABLE `guild_characters` (
	`user_id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`rank` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `guild_signups` (
	`mission_id` text NOT NULL,
	`user_id` text NOT NULL,
	PRIMARY KEY(`mission_id`, `user_id`),
	FOREIGN KEY (`user_id`) REFERENCES `guild_characters`(`user_id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `guild_signups_user` ON `guild_signups` (`user_id`);