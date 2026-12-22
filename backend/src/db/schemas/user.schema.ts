import {
  pgTable,
  serial,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  index,
  jsonb,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 255 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull().default(''),
  avatar: text('avatar'),
  title: varchar('title', { length: 150 }).notNull().default(''),
  bio: text('bio').default(''),
  // Public handle for friends (lowercase a-z, 0-9, _). Optional until the user picks one.
  username: varchar('username', { length: 20 }).unique(),
  // Personal invite link code (trymonkmode.in/?invite=CODE). Created on first use.
  inviteCode: varchar('invite_code', { length: 12 }).unique(),
  // Who invited this user (set once, when a brand-new account joins through an invite link).
  referredBy: integer('referred_by'),
  role: varchar('role', { length: 50 }).notNull().default('user'), // 'superadmin' | 'admin' | 'user'
  xp: integer('xp').notNull().default(0),
  level: integer('level').notNull().default(1),
  streak: integer('streak').notNull().default(1),
  // Avatar frame (Pro cosmetic), shown to friends and on leaderboards. 'none' = plain.
  avatarFrame: varchar('avatar_frame', { length: 20 }).notNull().default('none'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('users_email_idx').on(table.email),
  index('users_role_idx').on(table.role)
]);

export const userSettings = pgTable('user_settings', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  theme: varchar('theme', { length: 20 }).notNull().default('dark'), // 'dark' | 'light' | 'system'
  // App accent colour. 'cobalt' (blue) is free; the others are Monk Pro.
  accent: varchar('accent', { length: 20 }).notNull().default('cobalt'),
  // Weekly focus target in minutes (Pro). Null = no goal.
  weeklyFocusGoalMinutes: integer('weekly_focus_goal_minutes'),
  // Secret token for the private calendar feed (.ics) link (Pro). Null = feed off.
  calendarFeedToken: varchar('calendar_feed_token', { length: 64 }),
  timezone: varchar('timezone', { length: 100 }).notNull().default('UTC'),
  notificationsEnabled: boolean('notifications_enabled').notNull().default(true),
  emailNotifications: boolean('email_notifications').notNull().default(true),
  soundEffects: boolean('sound_effects').notNull().default(true),
  // Minutes before a task/event to send its reminder (0 = at the exact time)
  reminderLeadMinutes: integer('reminder_lead_minutes').notNull().default(10),
  // Per-type reminder switches (on top of notificationsEnabled)
  notifyTaskReminders: boolean('notify_task_reminders').notNull().default(true),
  notifyEventReminders: boolean('notify_event_reminders').notNull().default(true),
  notifyHabitReminders: boolean('notify_habit_reminders').notNull().default(true),
  // Planned rest days (0 = Sunday ... 6 = Saturday). Missing one of these doesn't break the streak.
  restDays: jsonb('rest_days').notNull().default([]),
  // Streak, focus time and level shown to friends and on leaderboards: 'public' | 'private'
  statsVisibility: varchar('stats_visibility', { length: 20 }).notNull().default('public'),
  // Personal data is sent to AI only after the user switches these on.
  aiJournalConsent: boolean('ai_journal_consent').notNull().default(false),
  aiFinanceConsent: boolean('ai_finance_consent').notNull().default(false),
  focusDuration: integer('focus_duration').notNull().default(25),
  shortBreakDuration: integer('short_break_duration').notNull().default(5),
  longBreakDuration: integer('long_break_duration').notNull().default(15),
  // A long break after this many focus sessions (Pro can change it).
  longBreakEvery: integer('long_break_every').notNull().default(4),
  // Daily body goals shown on the dashboard trackers.
  waterGoalGlasses: integer('water_goal_glasses').notNull().default(8),
  stepsGoal: integer('steps_goal').notNull().default(10000),
  sleepGoalMinutes: integer('sleep_goal_minutes').notNull().default(480),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('user_settings_user_id_idx').on(table.userId),
  uniqueIndex('user_settings_feed_token_idx').on(table.calendarFeedToken)
]);

export const userPlans = pgTable('user_plans', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
  planTier: varchar('plan_tier', { length: 50 }).notNull().default('free'), // 'free' | 'pro' | 'ai_ultra' | 'lifetime'
  planStatus: varchar('plan_status', { length: 50 }).notNull().default('active'), // 'active' | 'trialing' | 'canceled' | 'past_due'
  planExpiresAt: timestamp('plan_expires_at', { withTimezone: true }),
  stripeCustomerId: varchar('stripe_customer_id', { length: 255 }),
  stripeSubscriptionId: varchar('stripe_subscription_id', { length: 255 }),
  startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('user_plans_user_id_idx').on(table.userId),
  index('user_plans_tier_idx').on(table.planTier)
]);

export const userFavorites = pgTable('user_favorites', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  pageKey: varchar('page_key', { length: 50 }).notNull(),
  orderIndex: integer('order_index').notNull().default(0),
  isPinned: boolean('is_pinned').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('user_favorites_user_id_idx').on(table.userId),
  index('user_favorites_page_key_idx').on(table.pageKey)
]);

export const otps = pgTable('otps', {
  id: serial('id').primaryKey(),
  email: varchar('email', { length: 255 }).notNull(),
  otpHash: varchar('otp_hash', { length: 255 }).notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  isUsed: boolean('is_used').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('otps_email_idx').on(table.email)
]);

export const refreshTokens = pgTable('refresh_tokens', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
  ipAddress: varchar('ip_address', { length: 100 }),
  userAgent: text('user_agent'),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  isRevoked: boolean('is_revoked').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
}, (table) => [
  index('refresh_tokens_user_id_idx').on(table.userId),
  index('refresh_tokens_hash_idx').on(table.tokenHash)
]);
// One-time codes handed to the browser after Google sign-in. The browser swaps
// the code for a session (POST /auth/google/exchange), so tokens never appear
// in a URL. Codes expire after 2 minutes and work once.
export const authLoginCodes = pgTable('auth_login_codes', {
  id: serial('id').primaryKey(),
  codeHash: varchar('code_hash', { length: 128 }).notNull().unique(),
  userId: integer('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
  sessionId: integer('session_id').notNull().references(() => refreshTokens.id, { onDelete: 'cascade' }),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  usedAt: timestamp('used_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
});
