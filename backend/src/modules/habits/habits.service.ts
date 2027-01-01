import { eq, and, desc } from "drizzle-orm";
import { db } from "../../config/db.js";
import { habits } from "../../db/schema.js";
import { NotFoundError } from "../../utils/errors.js";
import type { CreateHabitInput, UpdateHabitInput } from "./habits.schema.js";
import {
  scheduleHabitReminder,
  cancelHabitReminder,
} from "../cron/reminders.cron.js";
import { addXp, removeXp, XP } from "../../utils/xp.js";
import { scheduleAchievementCheck } from "../achievements/achievement.service.js";

export async function getHabitsService(userId: number) {
  return db
    .select()
    .from(habits)
    .where(eq(habits.userId, userId))
    .orderBy(desc(habits.createdAt));
}

export async function createHabitService(
  userId: number,
  input: CreateHabitInput,
) {
  const [created] = await db
    .insert(habits)
    .values({
      userId,
      title: input.title,
      description: input.description,
      category: input.category,
      icon: input.icon || 'Zap',
      ...(input.color ? { color: input.color } : {}),
      frequency: input.frequency || 'daily',
      timeFrom: input.timeFrom,
      timeTo: input.timeTo,
      reminderEnabled: input.reminderEnabled ?? false,
      reminderTime: input.reminderTime,
      targetDays: input.targetDays || [0, 1, 2, 3, 4, 5, 6],
      completedDates: [],
      streak: 0,
      bestStreak: 0,
    })
    .returning();

  if (created.reminderEnabled) {
    scheduleHabitReminder(created).catch(() => {});
  }

  return created;
}

export async function updateHabitService(
  userId: number,
  habitId: number,
  input: UpdateHabitInput,
) {
  const [updated] = await db
    .update(habits)
    .set({
      ...input,
      // A new reminder time means today's reminder can go out again.
      ...(input.reminderTime !== undefined ? { lastReminderDate: null } : {}),
      updatedAt: new Date(),
    })
    .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
    .returning();

  if (!updated) {
    throw new NotFoundError("Habit not found.");
  }

  scheduleHabitReminder(updated).catch(() => {});

  return updated;
}

export async function toggleCheckInService(
  userId: number,
  habitId: number,
  dateStr: string,
) {
  const [habit] = await db
    .select()
    .from(habits)
    .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
    .limit(1);

  if (!habit) {
    throw new NotFoundError("Habit not found.");
  }

  const completed = (habit.completedDates as string[]) || [];
  const isCompleted = completed.includes(dateStr);

  let updatedDates: string[];
  let newStreak = habit.streak;

  if (isCompleted) {
    updatedDates = completed.filter((d) => d !== dateStr);
    newStreak = Math.max(0, newStreak - 1);
  } else {
    updatedDates = [...completed, dateStr];
    newStreak += 1;
  }

  const newBestStreak = Math.max(habit.bestStreak, newStreak);

  const [updated] = await db
    .update(habits)
    .set({
      completedDates: updatedDates,
      streak: newStreak,
      bestStreak: newBestStreak,
      updatedAt: new Date(),
    })
    .where(eq(habits.id, habitId))
    .returning();

  if (!isCompleted) {
    await addXp(userId, XP.habitCheckIn);
    scheduleAchievementCheck(userId);
  } else {
    // Unticking takes the check-in XP back.
    await removeXp(userId, XP.habitCheckIn);
  }

  return {
    habit: updated,
    checkedIn: !isCompleted,
    xpGained: !isCompleted ? 15 : 0,
  };
}

export async function deleteHabitService(userId: number, habitId: number) {
  cancelHabitReminder(habitId);

  const [deleted] = await db
    .delete(habits)
    .where(and(eq(habits.id, habitId), eq(habits.userId, userId)))
    .returning();

  if (!deleted) {
    throw new NotFoundError("Habit not found.");
  }

  return { message: "Habit deleted successfully." };
}
