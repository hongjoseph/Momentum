ALTER TABLE `daily_logs` ADD `study_note` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `daily_logs` ADD `project_note` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `daily_logs` ADD `physical_note` text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE `timed_sessions` ADD `note` text DEFAULT '' NOT NULL;