import { eq, and, desc, inArray, sql } from "drizzle-orm";
import { db } from "../../config/db.js";
import { tasks, userSettings } from "../../db/schema.js";
import { nextOccurrence } from "./recurrence.js";
import { dayInTimezone, userTimezone } from "../../utils/date.js";
import { BadRequestError, NotFoundError } from "../../utils/errors.js";
import type { BulkTasksInput, CreateTaskInput, Recurrence, UpdateTaskInput } from "./tasks.schema.js";
import {
  scheduleTaskReminder,
  cancelTaskReminder,
} from "../cron/reminders.cron.js";
import { resolveGoalLink } from "../goals/goals.service.js";
import { addXp, creationsEarningXp, removeXp, XP } from "../../utils/xp.js";
import { scheduleAchievementCheck } from "../achievements/achievement.service.js";

export async function getTasksService(
  userId: number,
  filters?: { dueDate?: string; completed?: boolean; priority?: string },
) {
  const conditions = [eq(tasks.userId, userId)];

  if (filters?.dueDate) {
    conditions.push(eq(tasks.dueDate, filters.dueDate));
  }
  if (filters?.completed !== undefined) {
    conditions.push(eq(tasks.completed, filters.completed));
  }
  if (filters?.priority) {
    conditions.push(eq(tasks.priority, filters.priority));
  }

  return db
    .select()
    .from(tasks)
    .where(and(...conditions))
    .orderBy(desc(tasks.createdAt));
}

export async function createTaskService(
  userId: number,
  input: CreateTaskInput,
  clientTz?: string,
) {
  const link = await resolveGoalLink(userId, input.goalId, input.milestoneId);
  const [created] = await db
    .insert(tasks)
    .values({
      userId,
      goalId: link.goalId,
      milestoneId: link.milestoneId,
      title: input.title,
      description: input.description,
      priority: input.priority,
      dueDate: input.dueDate,
      dueTime: input.dueTime,
      tags: input.tags,
      subtasks: input.subtasks,
      completed: input.completed,
      completedAt: input.completed ? new Date() : null,
      quadrant: input.quadrant,
      recurrence: input.recurrence ?? null,
      blockedBy: input.blockedBy ?? [],
    })
    .returning();

  await addXp(userId, XP.taskCreated * (await creationsEarningXp("tasks", userId, 1)));

  // Instantly schedule in-memory reminder if dueTime is provided
  if (created.dueTime) {
    scheduleTaskReminder(created, clientTz).catch(() => {});
  }

  return created;
}

export async function updateTaskService(
  userId: number,
  taskId: number,
  input: UpdateTaskInput,
  clientTz?: string,
) {
  const updateData: any = {
    ...input,
    updatedAt: new Date(),
  };

  if (input.dueDate !== undefined || input.dueTime !== undefined) {
    updateData.reminderSent = false;
  }

  if (input.completed !== undefined) {
    updateData.completedAt = input.completed ? new Date() : null;
  }

  if (input.goalId !== undefined || input.milestoneId !== undefined) {
    if (input.goalId === null) {
      // Unlink from any goal
      updateData.goalId = null;
      updateData.milestoneId = null;
    } else if (input.goalId === undefined && input.milestoneId === null) {
      // Only take it out of its milestone, keep the goal
      updateData.milestoneId = null;
    } else {
      // A new goal without a milestone clears the old milestone.
      const link = await resolveGoalLink(userId, input.goalId, input.milestoneId ?? null);
      updateData.goalId = link.goalId;
      updateData.milestoneId = link.milestoneId;
    }
  }

  const [updated] = await db
    .update(tasks)
    .set(updateData)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .returning();

  if (!updated) {
    throw new NotFoundError("Task not found.");
  }

  // Update in-memory timer
  if (updated.dueTime && !updated.completed) {
    scheduleTaskReminder(updated, clientTz).catch(() => {});
  } else {
    cancelTaskReminder(taskId);
  }

  return updated;
}

export async function toggleTaskService(userId: number, taskId: number) {
  const [existing] = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .limit(1);

  if (!existing) {
    throw new NotFoundError("Task not found.");
  }

  const nextCompleted = !existing.completed;
  const [updated] = await db
    .update(tasks)
    .set({
      completed: nextCompleted,
      completedAt: nextCompleted ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(tasks.id, taskId))
    .returning();

  let nextTask: typeof updated | null = null;
  let unblocked: { id: number; title: string }[] = [];
  if (nextCompleted) {
    cancelTaskReminder(taskId);
    await addXp(userId, XP.taskCompleted);
    scheduleAchievementCheck(userId);
    nextTask = await spawnNextOccurrence(updated);
    unblocked = await tasksUnblockedBy(userId, taskId);
  } else {
    // Undoing "done" takes the XP back, so done/undo/done can't farm XP.
    await removeXp(userId, XP.taskCompleted);
    if (updated.dueTime) scheduleTaskReminder(updated).catch(() => {});
  }

  return { task: updated, xpGained: nextCompleted ? 25 : 0, nextTask, unblocked };
}

export async function deleteTaskService(userId: number, taskId: number) {
  cancelTaskReminder(taskId);

  const [deleted] = await db
    .delete(tasks)
    .where(and(eq(tasks.id, taskId), eq(tasks.userId, userId)))
    .returning();

  if (!deleted) {
    throw new NotFoundError("Task not found or already deleted.");
  }

  return { message: "Task deleted successfully." };
}

/**
 * Saves many tasks in one go (an approved AI plan): creates the new ones and
 * sets date/time on existing ones, all or nothing.
 */
export async function bulkTasksService(userId: number, input: BulkTasksInput, clientTz?: string) {
  const ids = input.schedule.map((s) => s.id);
  if (ids.length) {
    const owned = await db
      .select({ id: tasks.id })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), inArray(tasks.id, ids)));
    if (owned.length !== ids.length) throw new NotFoundError("Some of those tasks no longer exist. Refresh and try again.");
  }

  const { created, scheduled } = await db.transaction(async (tx) => {
    const created = input.create.length
      ? await tx
          .insert(tasks)
          .values(
            input.create.map((t) => ({
              userId,
              title: t.title,
              description: t.description,
              priority: t.priority,
              quadrant: t.quadrant,
              tags: t.tags,
              subtasks: t.subtasks,
              dueDate: t.dueDate,
              dueTime: t.dueTime ?? null,
            })),
          )
          .returning()
      : [];
    const scheduled = [];
    for (const s of input.schedule) {
      const [row] = await tx
        .update(tasks)
        // Only what was sent changes (a missing time keeps the old one).
        .set({
          ...(s.dueDate !== undefined ? { dueDate: s.dueDate } : {}),
          ...(s.dueTime !== undefined ? { dueTime: s.dueTime } : {}),
          ...(s.priority ? { priority: s.priority } : {}),
          ...(s.quadrant ? { quadrant: s.quadrant } : {}),
          ...(s.dueDate !== undefined || s.dueTime !== undefined ? { reminderSent: false } : {}),
          updatedAt: new Date(),
        })
        .where(and(eq(tasks.id, s.id), eq(tasks.userId, userId)))
        .returning();
      if (row) scheduled.push(row);
    }
    return { created, scheduled };
  });

  if (created.length) await addXp(userId, XP.taskCreated * (await creationsEarningXp("tasks", userId, created.length)));
  for (const task of [...created, ...scheduled]) {
    if (task.dueTime && !task.completed) scheduleTaskReminder(task, clientTz).catch(() => {});
  }
  return { created, scheduled };
}

/**
 * A repeating task was completed: create its next occurrence (once; ticking it
 * off again after un-ticking won't make another).
 */
async function spawnNextOccurrence(task: typeof tasks.$inferSelect) {
  const rule = task.recurrence as Recurrence | null;
  if (!rule || task.recurrenceNextId) return null;
  const tz = await taskOwnerTimezone(task.userId);
  const nextDate = nextOccurrence(rule, task.dueDate, dayInTimezone(new Date(), tz));
  const steps = Array.isArray(task.subtasks) ? (task.subtasks as { id: string; title: string }[]) : [];
  const [next] = await db
    .insert(tasks)
    .values({
      userId: task.userId,
      goalId: task.goalId,
      milestoneId: task.milestoneId,
      title: task.title,
      description: task.description,
      priority: task.priority,
      quadrant: task.quadrant,
      tags: task.tags,
      // Same steps, all unticked.
      subtasks: steps.map((s) => ({ ...s, completed: false })),
      dueDate: nextDate,
      dueTime: task.dueTime,
      recurrence: rule,
    })
    .returning();
  await db.update(tasks).set({ recurrenceNextId: next.id }).where(eq(tasks.id, task.id));
  if (next.dueTime) scheduleTaskReminder(next).catch(() => {});
  return next;
}

async function taskOwnerTimezone(userId: number) {
  const [row] = await db.select({ tz: userSettings.timezone }).from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return userTimezone(row?.tz);
}

// ─── Dependencies ("blocked by") ─────────────────────────────────────────────

/**
 * Checks a task's dependencies: the user's own tasks, not itself, and no loop
 * (A waits on B while B waits on A, even through other tasks).
 */
export async function validateBlockedBy(userId: number, taskId: number | null, blockedBy: number[]) {
  const ids = [...new Set(blockedBy)];
  if (taskId && ids.includes(taskId)) throw new BadRequestError("A task can't wait on itself.");
  if (!ids.length) return ids;
  const rows = await db.select({ id: tasks.id, blockedBy: tasks.blockedBy }).from(tasks).where(eq(tasks.userId, userId)).limit(5000);
  const deps = new Map(rows.map((r) => [r.id, Array.isArray(r.blockedBy) ? (r.blockedBy as number[]) : []]));
  if (ids.some((id) => !deps.has(id))) throw new NotFoundError("One of those tasks doesn't exist.");
  if (taskId) {
    // Walk everything the new dependencies wait on; reaching this task means a loop.
    const seen = new Set<number>();
    const stack = [...ids];
    while (stack.length) {
      const id = stack.pop()!;
      if (id === taskId) throw new BadRequestError("That would make the tasks wait on each other forever.");
      if (seen.has(id)) continue;
      seen.add(id);
      stack.push(...(deps.get(id) ?? []));
    }
  }
  return ids;
}

/** Open tasks that were waiting only on `doneTaskId` (and are now free). */
async function tasksUnblockedBy(userId: number, doneTaskId: number) {
  const waiting = await db
    .select({ id: tasks.id, title: tasks.title, blockedBy: tasks.blockedBy })
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.completed, false), sql`${tasks.blockedBy} @> ${JSON.stringify([doneTaskId])}::jsonb`));
  if (!waiting.length) return [];
  const otherIds = [...new Set(waiting.flatMap((w) => (w.blockedBy as number[]).filter((id) => id !== doneTaskId)))];
  const stillOpen = otherIds.length
    ? new Set((await db.select({ id: tasks.id }).from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.completed, false), inArray(tasks.id, otherIds)))).map((r) => r.id))
    : new Set<number>();
  return waiting.filter((w) => (w.blockedBy as number[]).every((id) => id === doneTaskId || !stillOpen.has(id))).map((w) => ({ id: w.id, title: w.title }));
}
