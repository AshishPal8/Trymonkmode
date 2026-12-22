import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  date,
  index
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { users } from './user.schema.js';

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  goalId: integer('goal_id'), // linked goal / project (optional)
  milestoneId: integer('milestone_id'), // linked milestone inside that goal (optional)
  title: varchar('title', { length: 255 }).notNull(),
  description: text('description'),
  priority: varchar('priority', { length: 10 }).notNull().default('P2'), // 'P1' | 'P2' | 'P3' | 'P4'
  dueDate: date('due_date').notNull(), // YYYY-MM-DD
  dueTime: varchar('due_time', { length: 50 }),
  tags: jsonb('tags').notNull().default([]),
  subtasks: jsonb('subtasks').notNull().default([]),
  completed: boolean('completed').notNull().default(false),
  // When it was ticked off (used for streaks; editing a done task must not count as activity)
  completedAt: timestamp('completed_at', { withTimezone: true }),
  reminderSent: boolean('reminder_sent').notNull().default(false),
  quadrant: varchar('quadrant', { length: 50 }).notNull().default('notUrgent-important'),
  // Repeat rule, e.g. { freq: 'weekly', days: [1, 3] }. Null = one-off task.
  recurrence: jsonb('recurrence'),
  // The next occurrence made when this one was completed (so re-ticking doesn't make another).
  recurrenceNextId: integer('recurrence_next_id'),
  // Tasks that must be done first (Pro). Ids of the user's own tasks.
  blockedBy: jsonb('blocked_by').notNull().default([]),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('tasks_user_id_idx').on(table.userId),
  index('tasks_goal_id_idx').on(table.goalId),
  index('tasks_due_date_idx').on(table.dueDate),
  // Open tasks with a due time (used to rebuild the reminder queue)
  index('tasks_pending_reminder_idx')
    .on(table.dueDate)
    .where(sql`${table.completed} = false AND ${table.dueTime} IS NOT NULL`)
]);