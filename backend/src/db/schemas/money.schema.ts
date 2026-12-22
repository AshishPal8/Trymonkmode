import { pgTable, serial, integer, varchar, numeric, date, timestamp, index, uniqueIndex, boolean } from 'drizzle-orm/pg-core';
import { users } from './user.schema.js';

// Monthly spending limit per category (Pro).
export const budgets = pgTable('budgets', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  category: varchar('category', { length: 50 }).notNull(),
  monthlyLimit: numeric('monthly_limit', { precision: 12, scale: 2 }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [uniqueIndex('budgets_user_category_idx').on(table.userId, table.category)]);

// Things the user is saving up for (Pro).
export const savingsGoals = pgTable('savings_goals', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  name: varchar('name', { length: 80 }).notNull(),
  emoji: varchar('emoji', { length: 16 }).notNull().default('🎯'),
  target: numeric('target', { precision: 12, scale: 2 }).notNull(),
  saved: numeric('saved', { precision: 12, scale: 2 }).notNull().default('0'),
  deadline: date('deadline'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('savings_goals_user_idx').on(table.userId)]);

// Money that comes or goes every month (rent, Netflix, salary) (Pro). A
// transaction is added for it once a month, on `dayOfMonth`.
export const recurringTransactions = pgTable('recurring_transactions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  title: varchar('title', { length: 120 }).notNull(),
  amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
  type: varchar('type', { length: 10 }).notNull().default('expense'), // 'expense' | 'income'
  category: varchar('category', { length: 50 }).notNull().default('Bills'),
  paymentMethod: varchar('payment_method', { length: 50 }).notNull().default('Auto-debit'),
  dayOfMonth: integer('day_of_month').notNull(), // 1–28, so every month has it
  active: boolean('active').notNull().default(true),
  lastPostedMonth: varchar('last_posted_month', { length: 7 }), // 'YYYY-MM'
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, (table) => [index('recurring_tx_user_idx').on(table.userId)]);
