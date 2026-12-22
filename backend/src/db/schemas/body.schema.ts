import { pgTable, serial, integer, date, timestamp, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './user.schema.js';

// One row per user per day: water, steps and sleep, logged with quick taps
// on the dashboard. A day with no row means nothing logged yet.
export const bodyLogs = pgTable('body_logs', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  day: date('day').notNull(), // YYYY-MM-DD in the user's own timezone
  waterGlasses: integer('water_glasses').notNull().default(0),
  steps: integer('steps').notNull().default(0),
  sleepMinutes: integer('sleep_minutes').notNull().default(0), // the night before this day
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex('body_logs_user_day_idx').on(table.userId, table.day),
]);
