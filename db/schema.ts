import { integer, sqliteTable, text, primaryKey } from "drizzle-orm/sqlite-core";
export const dailyLogs = sqliteTable("daily_logs", {
  userId: text("user_id").notNull(),
  date: text("date").notNull(),
  study: integer("study").notNull().default(0),
  project: integer("project").notNull().default(0),
  physical: integer("physical").notNull().default(0),
  spiritual: integer("spiritual").notNull().default(0),
  studyNote: text("study_note").notNull().default(""),
  projectNote: text("project_note").notNull().default(""),
  physicalNote: text("physical_note").notNull().default(""),
}, t => [primaryKey({columns:[t.userId,t.date]})]);

export const timedSessions = sqliteTable("timed_sessions", {
  userId:text("user_id").notNull(),
  id:text("id").notNull(),
  category:text("category").notNull(),
  date:text("date").notNull(),
  durationSeconds:integer("duration_seconds").notNull(),
  completedAt:integer("completed_at").notNull(),
  note:text("note").notNull().default(""),
  source:text("source",{enum:["timed","manual"]}).notNull().default("timed"),
  deleted:integer("deleted",{mode:"boolean"}).notNull().default(false),
},t=>[primaryKey({columns:[t.userId,t.id]})]);

export const achievements = sqliteTable("achievements", {
  userId: text("user_id").notNull(),
  id: text("id").notNull(),
  board: text("board", {enum:["personal","school","gym"]}).notNull(),
  title: text("title").notNull(),
  date: text("date").notNull(),
  note: text("note").notNull().default(""),
  deleted: integer("deleted", {mode:"boolean"}).notNull().default(false),
}, t=>[primaryKey({columns:[t.userId,t.id]})]);
