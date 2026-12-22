import { pgTable, serial, integer, varchar, timestamp, index, jsonb, uniqueIndex } from 'drizzle-orm/pg-core';
import { users } from './user.schema.js';

// One row per AI call. Credits are reserved ("pending") before the call and
// set to 0 if it fails, so failed calls never cost the user anything.
export const aiUsage = pgTable('ai_usage', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  feature: varchar('feature', { length: 40 }).notNull(), // e.g. 'task_breakdown'
  model: varchar('model', { length: 60 }).notNull(),
  status: varchar('status', { length: 10 }).notNull().default('pending'), // 'pending' | 'success' | 'failed'
  credits: integer('credits').notNull().default(0),
  inputTokens: integer('input_tokens').notNull().default(0),
  outputTokens: integer('output_tokens').notNull().default(0), // includes thinking tokens (billed as output)
  costMicroUsd: integer('cost_micro_usd').notNull().default(0), // estimated cost, 1 = $0.000001
  latencyMs: integer('latency_ms').notNull().default(0),
  error: varchar('error', { length: 200 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index('ai_usage_user_created_idx').on(table.userId, table.createdAt),
  index('ai_usage_created_idx').on(table.createdAt),
]);

// Extra credits an admin gave a user (support, giveaways). They add to the
// allowance of the period they were given in.
export const aiCreditGrants = pgTable('ai_credit_grants', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  credits: integer('credits').notNull(),
  reason: varchar('reason', { length: 200 }).notNull().default(''),
  grantedBy: integer('granted_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('ai_credit_grants_user_idx').on(table.userId, table.createdAt)]);

// AI settings admins can change without a deploy (one row, key = 'ai').
export const aiConfig = pgTable('ai_config', {
  key: varchar('key', { length: 20 }).primaryKey(),
  value: jsonb('value').notNull().default({}),
  updatedBy: integer('updated_by').references(() => users.id, { onDelete: 'set null' }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

// Saved AI write-ups, one per user per period, so opening the page again
// doesn't spend credits. kind = 'weekly' (period = last day of the 7 days)
// or 'briefing' (period = the day).
export const aiReports = pgTable('ai_reports', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  kind: varchar('kind', { length: 20 }).notNull(),
  period: varchar('period', { length: 20 }).notNull(),
  content: jsonb('content').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('ai_reports_user_kind_period_idx').on(table.userId, table.kind, table.period)]);
