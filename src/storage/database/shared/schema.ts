import { pgTable, serial, timestamp, text, varchar, integer, jsonb, index } from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"


export const healthCheck = pgTable("health_check", {
	id: serial().notNull(),
	updatedAt: timestamp("updated_at", { withTimezone: true, mode: 'string' }).defaultNow(),
});

export const interviewRecords = pgTable(
  "interview_records",
  {
    id: varchar("id", { length: 36 }).primaryKey().default(sql`gen_random_uuid()`),
    resume_text: text("resume_text").notNull(),
    target_position: varchar("target_position", { length: 200 }),
    score: integer("score"),
    summary: text("summary"),
    strengths: text("strengths"),
    improvements: text("improvements"),
    tips: text("tips"),
    messages: jsonb("messages").notNull().default(sql`'[]'::jsonb`),
    question_count: integer("question_count").default(0),
    duration_seconds: integer("duration_seconds").default(0),
    status: varchar("status", { length: 20 }).notNull().default("completed"),
    created_at: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("interview_records_created_at_idx").on(table.created_at),
    index("interview_records_status_idx").on(table.status),
  ]
);
