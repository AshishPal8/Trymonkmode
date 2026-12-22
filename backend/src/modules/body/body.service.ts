import { and, eq } from "drizzle-orm";
import { db } from "../../config/db.js";
import { bodyLogs, userSettings } from "../../db/schema.js";
import type { UpdateBodyGoalsInput, UpdateBodyLogInput } from "./body.schema.js";

const DEFAULT_GOALS = { waterGoalGlasses: 8, stepsGoal: 10000, sleepGoalMinutes: 480 };

async function getGoals(userId: number) {
  const [row] = await db
    .select({
      waterGoalGlasses: userSettings.waterGoalGlasses,
      stepsGoal: userSettings.stepsGoal,
      sleepGoalMinutes: userSettings.sleepGoalMinutes,
    })
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);
  return row ?? DEFAULT_GOALS;
}

/** The day's water, steps and sleep, plus the user's goals. */
export async function getBodyDayService(userId: number, day: string) {
  const [[log], goals] = await Promise.all([
    db
      .select()
      .from(bodyLogs)
      .where(and(eq(bodyLogs.userId, userId), eq(bodyLogs.day, day)))
      .limit(1),
    getGoals(userId),
  ]);
  return {
    day,
    waterGlasses: log?.waterGlasses ?? 0,
    steps: log?.steps ?? 0,
    sleepMinutes: log?.sleepMinutes ?? 0,
    goals,
  };
}

/** Saves the new totals for the day (creates the row on first tap). */
export async function updateBodyDayService(userId: number, day: string, input: UpdateBodyLogInput) {
  await db
    .insert(bodyLogs)
    .values({ userId, day, ...input })
    .onConflictDoUpdate({
      target: [bodyLogs.userId, bodyLogs.day],
      set: { ...input, updatedAt: new Date() },
    });
  return getBodyDayService(userId, day);
}

export async function updateBodyGoalsService(userId: number, input: UpdateBodyGoalsInput) {
  await db
    .insert(userSettings)
    .values({ userId, ...input })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { ...input, updatedAt: new Date() },
    });
  return getGoals(userId);
}
