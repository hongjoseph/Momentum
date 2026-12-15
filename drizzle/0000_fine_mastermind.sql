CREATE TABLE `daily_logs` (
	`user_id` text NOT NULL,
	`date` text NOT NULL,
	`study` integer DEFAULT 0 NOT NULL,
	`project` integer DEFAULT 0 NOT NULL,
	`physical` integer DEFAULT 0 NOT NULL,
	`spiritual` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`user_id`, `date`)
);
