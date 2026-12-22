import { eq, desc } from "drizzle-orm";
import { db } from "../../config/db.js";
import {
  users,
  userSettings,
  userPlans,
  userFavorites,
} from "../../db/schema.js";
import { NotFoundError } from "../../utils/errors.js";
import { getFullUserProfile } from "../auth/auth.service.js";
import { rebuildReminders } from "../cron/reminders.cron.js";
import type {
  UpdateProfileInput,
  UpdateUserRoleTierInput,
} from "./user.schema.js";
import { forgetAuthUser } from "../../middlewares/authCache.js";

export async function getProfileService(userId: number) {
  const profile = await getFullUserProfile(userId);
  if (!profile) {
    throw new NotFoundError("User not found.");
  }
  return profile;
}

export async function updateProfileService(
  userId: number,
  input: UpdateProfileInput,
) {
  const userUpdates: any = {};
  if (input.name !== undefined) userUpdates.name = input.name;
  if (input.avatar !== undefined) userUpdates.avatar = input.avatar;
  if (input.title !== undefined) userUpdates.title = input.title;
  if (input.bio !== undefined) userUpdates.bio = input.bio;
  if (input.avatarFrame !== undefined) userUpdates.avatarFrame = input.avatarFrame;

  if (Object.keys(userUpdates).length > 0) {
    userUpdates.updatedAt = new Date();
    await db.update(users).set(userUpdates).where(eq(users.id, userId));
    forgetAuthUser(userId); // name is part of the cached session
  }

  const settingsUpdates: any = {};
  if (input.theme !== undefined) settingsUpdates.theme = input.theme;
  if (input.accent !== undefined) settingsUpdates.accent = input.accent;
  if (input.weeklyFocusGoalMinutes !== undefined) settingsUpdates.weeklyFocusGoalMinutes = input.weeklyFocusGoalMinutes;
  for (const key of ["focusDuration", "shortBreakDuration", "longBreakDuration", "longBreakEvery"] as const) {
    if (input[key] !== undefined) settingsUpdates[key] = input[key];
  }
  if (input.timezone !== undefined) settingsUpdates.timezone = input.timezone;
  if (input.notificationsEnabled !== undefined) {
    settingsUpdates.notificationsEnabled = input.notificationsEnabled;
  }
  if (input.emailNotifications !== undefined)
    settingsUpdates.emailNotifications = input.emailNotifications;
  if (input.soundEffects !== undefined)
    settingsUpdates.soundEffects = input.soundEffects;
  if (input.reminderLeadMinutes !== undefined)
    settingsUpdates.reminderLeadMinutes = input.reminderLeadMinutes;
  if (input.restDays !== undefined) {
    settingsUpdates.restDays = [...new Set(input.restDays)].sort();
  }
  for (const key of [
    "notifyTaskReminders",
    "notifyEventReminders",
    "notifyHabitReminders",
  ] as const) {
    if (input[key] !== undefined) settingsUpdates[key] = input[key];
  }

  if (Object.keys(settingsUpdates).length > 0) {
    settingsUpdates.updatedAt = new Date();
    // Upsert: accounts without a settings row used to lose these changes silently.
    await db
      .insert(userSettings)
      .values({ userId, ...settingsUpdates })
      .onConflictDoUpdate({ target: userSettings.userId, set: settingsUpdates });

    // Send times depend on timezone and lead time, so recompute them after
    // the new values are saved. (Turning notifications off/on needs nothing:
    // the worker checks the setting when it sends.)
    if (input.timezone !== undefined || input.reminderLeadMinutes !== undefined) {
      rebuildReminders(userId).catch(() => {});
    }
  }

  if (input.favorites !== undefined && Array.isArray(input.favorites)) {
    await db.delete(userFavorites).where(eq(userFavorites.userId, userId));

    for (let i = 0; i < input.favorites.length; i++) {
      await db.insert(userFavorites).values({
        userId,
        pageKey: input.favorites[i],
        orderIndex: i + 1,
        isPinned: true,
      });
    }
  }

  return getFullUserProfile(userId);
}

/** Admin user list: one query, only the columns the table shows (it used to load each full profile). */
export async function getAllUsersService() {
  const rows = await db
    .select({
      id: users.id,
      email: users.email,
      name: users.name,
      avatar: users.avatar,
      role: users.role,
      planTier: userPlans.planTier,
      level: users.level,
      xp: users.xp,
      streak: users.streak,
      createdAt: users.createdAt,
    })
    .from(users)
    .leftJoin(userPlans, eq(userPlans.userId, users.id))
    .orderBy(desc(users.createdAt));
  return rows.map((r) => ({ ...r, planTier: r.planTier || "free" }));
}

export async function updateUserRoleTierService(
  targetUserId: number,
  input: UpdateUserRoleTierInput,
) {
  forgetAuthUser(targetUserId); // role / plan apply on their next request
  if (input.role !== undefined) {
    await db
      .update(users)
      .set({ role: input.role, updatedAt: new Date() })
      .where(eq(users.id, targetUserId));
  }

  const planUpdates: any = {};
  if (input.planTier !== undefined) planUpdates.planTier = input.planTier;
  if (input.planStatus !== undefined) planUpdates.planStatus = input.planStatus;

  if (Object.keys(planUpdates).length > 0) {
    planUpdates.updatedAt = new Date();
    await db
      .update(userPlans)
      .set(planUpdates)
      .where(eq(userPlans.userId, targetUserId));
  }

  return getFullUserProfile(targetUserId);
}
