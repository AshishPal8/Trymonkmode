import { ACCENTS, AVATAR_FRAMES } from '../billing/accents.js';
import { z } from 'zod';

export const updateProfileSchema = z.object({
  name: z.string().min(1).max(150).optional(),
  avatar: z.string().url().optional(),
  title: z.string().max(150).optional(),
  bio: z.string().max(500).optional(),
  theme: z.enum(['dark', 'light', 'system']).optional(),
  accent: z.enum(ACCENTS).optional(),
  avatarFrame: z.enum(AVATAR_FRAMES).optional(),
  // Weekly focus target, 1–80 hours; null removes it.
  weeklyFocusGoalMinutes: z.number().int().min(60).max(4800).nullable().optional(),
  // Pomodoro timer (custom breaks are Pro)
  focusDuration: z.number().int().min(5).max(180).optional(),
  shortBreakDuration: z.number().int().min(1).max(30).optional(),
  longBreakDuration: z.number().int().min(5).max(60).optional(),
  longBreakEvery: z.number().int().min(2).max(8).optional(),
  favorites: z.array(z.string()).optional(),
  timezone: z.string().max(100).optional(),
  notificationsEnabled: z.boolean().optional(),
  emailNotifications: z.boolean().optional(),
  soundEffects: z.boolean().optional(),
  reminderLeadMinutes: z.number().int().min(0).max(120).optional(),
  notifyTaskReminders: z.boolean().optional(),
  notifyEventReminders: z.boolean().optional(),
  notifyHabitReminders: z.boolean().optional(),
  // Up to 2 planned rest weekdays (0 = Sunday)
  restDays: z.array(z.number().int().min(0).max(6)).max(2).optional(),
});

export const updateUserRoleTierSchema = z.object({
  role: z.enum(['superadmin', 'admin', 'user']).optional(),
  planTier: z.enum(['free', 'pro', 'ai_ultra', 'lifetime']).optional(),
  planStatus: z.enum(['active', 'trialing', 'canceled', 'past_due']).optional(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
export type UpdateUserRoleTierInput = z.infer<typeof updateUserRoleTierSchema>;