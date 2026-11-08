import { pgTable, serial, integer, varchar, timestamp, boolean, jsonb, index } from 'drizzle-orm/pg-core';
import { users } from './user.schema.js';

// One row per Razorpay subscription a user starts.
// status mirrors Razorpay: created | authenticated | active | pending | halted | cancelled | completed | expired
export const subscriptions = pgTable('subscriptions', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  razorpaySubscriptionId: varchar('razorpay_subscription_id', { length: 64 }).notNull().unique(),
  planId: varchar('plan_id', { length: 30 }).notNull(), // 'pro_monthly' | 'pro_yearly'
  status: varchar('status', { length: 20 }).notNull().default('created'),
  currentStart: timestamp('current_start', { withTimezone: true }),
  currentEnd: timestamp('current_end', { withTimezone: true }),
  cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('subscriptions_user_idx').on(table.userId),
]);

// Every successful or failed charge we hear about.
export const payments = pgTable('payments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  razorpayPaymentId: varchar('razorpay_payment_id', { length: 64 }).notNull().unique(),
  razorpaySubscriptionId: varchar('razorpay_subscription_id', { length: 64 }),
  amount: integer('amount').notNull(), // paise
  currency: varchar('currency', { length: 8 }).notNull().default('INR'),
  status: varchar('status', { length: 20 }).notNull(), // captured | failed | refunded | ...
  method: varchar('method', { length: 30 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('payments_user_idx').on(table.userId, table.createdAt),
]);

// Razorpay webhook events we've processed (each event id once), kept for debugging.
export const billingEvents = pgTable('billing_events', {
  id: serial('id').primaryKey(),
  eventId: varchar('event_id', { length: 64 }).notNull().unique(),
  type: varchar('type', { length: 60 }).notNull(),
  payload: jsonb('payload').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});
