CREATE TABLE `timed_sessions` (
	`user_id` text NOT NULL,
	`id` text NOT NULL,
	`category` text NOT NULL,
	`date` text NOT NULL,
	`duration_seconds` integer NOT NULL,
	`completed_at` integer NOT NULL,
	`deleted` integer DEFAULT false NOT NULL,
	PRIMARY KEY(`user_id`, `id`)
);
