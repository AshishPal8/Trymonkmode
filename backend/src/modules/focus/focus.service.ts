import { isPaidTier } from "../billing/billing.plans.js";
import { loadUserTimezone } from "../ai/stats.js";
import { addDays, dayInTimezone, weekStartOf } from "../../utils/date.js";
import { and, desc, eq, gt, gte, lt, sql } from "drizzle-orm";
import { db } from "../../config/db.js";
import { focusPresence, focusSessions, tasks } from "../../db/schema.js";
import { BadRequestError, ConflictError } from "../../utils/errors.js";
import type { CreateFocusSessionInput } from "./focus.schema.js";
import { goalIdOfTask } from "../goals/goals.service.js";
import { addXp, XP } from "../../utils/xp.js";
import { scheduleAchievementCheck } from "../achievements/achievement.service.js";


export async function createFocusSessionService(
  userId: number,
  input: CreateFocusSessionInput,
) {
  const now = Date.now();
  const startedMs = input.startedAt.getTime();
  const endedMs = input.endedAt.getTime();
  const wallClockMinutes = (endedMs - startedMs) / 60000;

  // Basic sanity checks so XP can't be farmed with fake sessions.
  if (endedMs > now + 2 * 60000 || startedMs > endedMs) {
    throw new BadRequestError("Session times look wrong.");
  }
  if (input.durationMinutes > Math.ceil(wallClockMinutes) + 1) {
    throw new BadRequestError("Focused time can't be longer than the session itself.");
  }
  if (startedMs < now - 24 * 60 * 60000) {
    throw new BadRequestError("Sessions can only be saved within a day.");
  }
  // The same minutes can't be saved twice (that would count the XP twice).
  // A minute of overlap is allowed for clock differences.
  const [overlap] = await db
    .select({ id: focusSessions.id })
    .from(focusSessions)
    .where(and(eq(focusSessions.userId, userId), lt(focusSessions.startedAt, new Date(endedMs - 60000)), gt(focusSessions.endedAt, new Date(startedMs + 60000))))
    .limit(1);
  if (overlap) throw new ConflictError("This focus time is already saved.");

  const xpGained = input.durationMinutes * XP.focusPerMinute;

  // Time spent on a task also counts toward that task's goal.
  const goalId = input.taskId ? await goalIdOfTask(userId, input.taskId) : null;

  // Saving the session also ends "focusing now" (saves the app a second call).
  const [[session]] = await Promise.all([
    db.insert(focusSessions).values({ userId, ...input, goalId }).returning(),
    db.delete(focusPresence).where(eq(focusPresence.userId, userId)),
  ]);

  await addXp(userId, xpGained);
  scheduleAchievementCheck(userId);

  return { session, xpGained };
}

/** Free plans see the last 30 days of focus history; Pro sees all of it. */
export const FREE_FOCUS_HISTORY_DAYS = 30;

export async function listFocusSessionsService(userId: number, days = 90, planTier = "free") {
  const allowed = isPaidTier(planTier) ? days : Math.min(days, FREE_FOCUS_HISTORY_DAYS);
  const since = new Date(Date.now() - allowed * 86400000);
  const rows = await db
    .select({ session: focusSessions, taskTitle: tasks.title })
    .from(focusSessions)
    .leftJoin(tasks, and(eq(tasks.id, focusSessions.taskId), eq(tasks.userId, userId)))
    .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, since)))
    .orderBy(desc(focusSessions.endedAt))
    .limit(5000);
  return rows.map((r) => ({ ...r.session, taskTitle: r.taskTitle }));
}

// ─── Weekly focus report (Pro) ───────────────────────────────────────────────

const WEEKDAY = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** One week (Mon–Sun, the user's timezone) of focus, compared with the week before. `weeksAgo` 0 = this week. */
export async function focusReportService(userId: number, planTier: string, weeksAgo = 0, clientTz?: string) {
  if (!isPaidTier(planTier)) return { locked: true as const };
  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const monday = addDays(weekStartOf(today), -7 * weeksAgo);
  const prevMonday = addDays(monday, -7);
  const sunday = addDays(monday, 6);

  const rows = await db
    .select({
      day: sql<string>`to_char(${focusSessions.startedAt} at time zone ${tz}, 'YYYY-MM-DD')`,
      hour: sql<number>`extract(hour from ${focusSessions.startedAt} at time zone ${tz})::int`,
      minutes: focusSessions.durationMinutes,
      planned: focusSessions.plannedMinutes,
      completed: focusSessions.completed,
      mode: focusSessions.mode,
      tag: focusSessions.tag,
      notes: focusSessions.notes,
    })
    .from(focusSessions)
    .where(and(eq(focusSessions.userId, userId), gte(focusSessions.startedAt, new Date(Date.parse(`${prevMonday}T00:00:00Z`) - 86400000))))
    .limit(3000);

  const week = rows.filter((r) => r.day >= monday && r.day <= sunday);
  const prev = rows.filter((r) => r.day >= prevMonday && r.day < monday);
  const total = week.reduce((n, r) => n + r.minutes, 0);
  const pomodoros = week.filter((r) => r.mode === "pomodoro");
  const notes = week.filter((r) => r.notes && r.notes.trim());
  const byTag = new Map<string, number>();
  for (const r of week) byTag.set(r.tag, (byTag.get(r.tag) ?? 0) + r.minutes);
  const byHour = new Map<number, number>();
  for (const r of week) byHour.set(r.hour, (byHour.get(r.hour) ?? 0) + r.minutes);
  const bestHour = [...byHour.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => ({
    date: d,
    day: WEEKDAY[new Date(`${d}T12:00:00Z`).getUTCDay()],
    minutes: week.filter((r) => r.day === d).reduce((n, r) => n + r.minutes, 0),
    sessions: week.filter((r) => r.day === d).length,
  }));

  return {
    locked: false as const,
    weekStart: monday,
    weekEnd: sunday,
    isThisWeek: weeksAgo === 0,
    totalMinutes: total,
    prevTotalMinutes: prev.reduce((n, r) => n + r.minutes, 0),
    sessions: week.length,
    prevSessions: prev.length,
    avgSessionMinutes: week.length ? Math.round(total / week.length) : 0,
    longestSessionMinutes: week.reduce((m, r) => Math.max(m, r.minutes), 0),
    /** Pomodoros that ran the full planned time. */
    completionPct: pomodoros.length ? Math.round((pomodoros.filter((r) => r.completed).length / pomodoros.length) * 100) : null,
    distractions: {
      sessionsWithNotes: notes.length,
      notes: notes.reduce((n, r) => n + r.notes!.split("\n").filter((l) => l.trim()).length, 0),
      pctOfSessions: week.length ? Math.round((notes.length / week.length) * 100) : 0,
    },
    focusDays: days.filter((d) => d.minutes > 0).length,
    bestHour,
    byTag: [...byTag.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([tag, minutes]) => ({ tag, minutes, pct: total ? Math.round((minutes / total) * 100) : 0 })),
    days,
  };
}
