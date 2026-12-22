import { pgTable, serial, integer, varchar, timestamp, index, jsonb } from 'drizzle-orm/pg-core';
import { users } from './user.schema.js';

// Saved routines (Pro): a named set of tasks applied to a day in one click.
// items: [{ title, priority, dayOffset, dueTime?, subtasks? }]
export const taskTemplates = pgTable('task_templates', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 80 }).notNull(),
  emoji: varchar('emoji', { length: 16 }).notNull().default('📋'),
  items: jsonb('items').notNull().default([]),
  timesUsed: integer('times_used').notNull().default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('task_templates_user_idx').on(table.userId)]);
