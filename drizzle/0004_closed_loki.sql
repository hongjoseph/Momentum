CREATE TABLE `achievements` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`board` text NOT NULL,
	`title` text NOT NULL,
	`date` text NOT NULL,
	`note` text DEFAULT '' NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
