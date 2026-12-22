// Real numbers from the user's own data, for the weekly report and the daily
// briefing. AI only puts these into words; it never makes up numbers.

import { and, eq, gte, lte, or } from "drizzle-orm";
import { db } from "../../config/db.js";
import { calendarEvents, focusSessions, goals, habits, tasks, userSettings } from "../../db/schema.js";
import { addDays, dayInTimezone, dayOfWeek, daysAgo, hourInTimezone, userTimezone } from "../../utils/date.js";
import { getStreakStatusService } from "../streak/streak.service.js";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const TIME_BUCKETS = [
  { key: "early morning", from: 5, to: 9 },
  { key: "morning", from: 9, to: 13 },
  { key: "afternoon", from: 13, to: 17 },
  { key: "evening", from: 17, to: 22 },
  { key: "late night", from: 22, to: 29 },
] as const;

const bucketOf = (hour: number) =>
  TIME_BUCKETS.find((b) => (hour >= b.from && hour < b.to) || (hour + 24 >= b.from && hour + 24 < b.to))?.key ?? "morning";

const pct = (done: number, total: number) => (total > 0 ? Math.round((done / total) * 100) : null);

export async function loadUserTimezone(userId: number, clientTz?: string) {
  const [row] = await db.select({ tz: userSettings.timezone }).from(userSettings).where(eq(userSettings.userId, userId)).limit(1);
  return userTimezone(row?.tz && row.tz !== "UTC" ? row.tz : clientTz);
}

// ─── Weekly stats ────────────────────────────────────────────────────────────

type TaskRow = { title: string; priority: string; dueDate: string; completed: boolean; completedAt: Date | null; goalId: number | null };
type HabitRow = { title: string; targetDays: unknown; completedDates: unknown; createdAt: Date };
type FocusRow = { minutes: number; startedAt: Date; endedAt: Date };
type GoalRow = { id: number; title: string; deadline: string | null };

export type WeeklyStats = ReturnType<typeof computeWeeklyStats> & { streak: number };

/**
 * The last 7 days (ending `today`) compared with the 7 before.
 * Pure: give it rows, get numbers (easy to test).
 */
export function computeWeeklyStats(
  rows: { tasks: TaskRow[]; habits: HabitRow[]; focus: FocusRow[]; goals: GoalRow[] },
  today: string,
  tz: string,
) {
  const start = addDays(today, -6);
  const prevStart = addDays(today, -13);
  const prevEnd = addDays(today, -7);
  const day = (d: Date) => dayInTimezone(d, tz);
  const inWeek = (d: string) => d >= start && d <= today;
  const inPrev = (d: string) => d >= prevStart && d <= prevEnd;

  // Tasks
  const planned = rows.tasks.filter((t) => inWeek(t.dueDate));
  const plannedDone = planned.filter((t) => t.completed).length;
  const doneThisWeek = rows.tasks.filter((t) => t.completed && t.completedAt && inWeek(day(t.completedAt)));
  const donePrevWeek = rows.tasks.filter((t) => t.completed && t.completedAt && inPrev(day(t.completedAt))).length;
  const overdueOpen = rows.tasks.filter((t) => !t.completed && t.dueDate < today);
  const p1Planned = planned.filter((t) => t.priority === "P1");

  // Focus
  const focusWeek = rows.focus.filter((f) => inWeek(day(f.endedAt)));
  const focusMinutes = focusWeek.reduce((n, f) => n + f.minutes, 0);
  const focusPrevMinutes = rows.focus.filter((f) => inPrev(day(f.endedAt))).reduce((n, f) => n + f.minutes, 0);
  const byBucket = new Map<string, number>();
  for (const f of focusWeek) {
    const k = bucketOf(hourInTimezone(f.startedAt, tz));
    byBucket.set(k, (byBucket.get(k) ?? 0) + f.minutes);
  }
  const bestTime = [...byBucket.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  // Per day (tasks done + focus), for the best/worst day
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((d) => ({
    date: d,
    day: DAY_NAMES[dayOfWeek(d)],
    tasksDone: doneThisWeek.filter((t) => day(t.completedAt!) === d).length,
    focusMinutes: focusWeek.filter((f) => day(f.endedAt) === d).reduce((n, f) => n + f.minutes, 0),
    habitsDone: rows.habits.filter((h) => Array.isArray(h.completedDates) && (h.completedDates as string[]).includes(d)).length,
  }));
  const score = (d: (typeof days)[number]) => d.tasksDone * 25 + d.focusMinutes + d.habitsDone * 10;
  const active = days.filter((d) => score(d) > 0);
  const bestDay = active.length ? [...active].sort((a, b) => score(b) - score(a))[0].day : null;
  const quietDays = days.filter((d) => score(d) === 0).map((d) => d.day);

  // Habits: done vs due, this week and last; weekdays vs weekend
  const habitStats = rows.habits.map((h) => {
    const target = Array.isArray(h.targetDays) ? (h.targetDays as number[]) : [0, 1, 2, 3, 4, 5, 6];
    const doneSet = new Set(Array.isArray(h.completedDates) ? (h.completedDates as string[]) : []);
    const created = day(h.createdAt);
    const count = (from: string, n: number) => {
      let due = 0, done = 0, weekdayMiss = 0, weekendMiss = 0;
      for (let i = 0; i < n; i++) {
        const d = addDays(from, i);
        const dow = dayOfWeek(d);
        if (d < created || !target.includes(dow)) continue;
        due++;
        if (doneSet.has(d)) done++;
        else if (dow === 0 || dow === 6) weekendMiss++;
        else weekdayMiss++;
      }
      return { due, done, weekdayMiss, weekendMiss };
    };
    const week = count(start, 7);
    const prev = count(prevStart, 7);
    return { title: h.title.slice(0, 80), ...week, rate: pct(week.done, week.due), prevDue: prev.due, prevDone: prev.done };
  });
  const sum = (key: "due" | "done" | "prevDue" | "prevDone") => habitStats.reduce((n, h) => n + h[key], 0);

  // Goals: tasks done this week per active goal
  const goalStats = rows.goals.map((g) => {
    const linked = rows.tasks.filter((t) => t.goalId === g.id);
    return {
      title: g.title.slice(0, 80),
      deadline: g.deadline,
      tasksDoneThisWeek: linked.filter((t) => t.completed && t.completedAt && inWeek(day(t.completedAt))).length,
      tasksLeft: linked.filter((t) => !t.completed).length,
      progress: pct(linked.filter((t) => t.completed).length, linked.length),
    };
  });

  return {
    from: start,
    to: today,
    tasks: {
      planned: planned.length,
      plannedDone,
      completionRate: pct(plannedDone, planned.length),
      doneThisWeek: doneThisWeek.length,
      donePrevWeek,
      overdueOpen: overdueOpen.length,
      p1Planned: p1Planned.length,
      p1Done: p1Planned.filter((t) => t.completed).length,
      oldestOverdue: overdueOpen.sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 3).map((t) => t.title.slice(0, 80)),
    },
    focus: { minutes: focusMinutes, prevMinutes: focusPrevMinutes, sessions: focusWeek.length, bestTime },
    days: { bestDay, quietDays, perDay: days },
    habits: {
      rate: pct(sum("done"), sum("due")),
      prevRate: pct(sum("prevDone"), sum("prevDue")),
      list: habitStats.filter((h) => h.due > 0).map(({ prevDue: _pd, prevDone: _pn, ...h }) => h),
    },
    goals: goalStats,
  };
}

export async function getWeeklyStats(userId: number, clientTz?: string): Promise<WeeklyStats> {
  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const since = daysAgo(15);
  const [taskRows, habitRows, focusRows, goalRows, streak] = await Promise.all([
    db
      .select({ title: tasks.title, priority: tasks.priority, dueDate: tasks.dueDate, completed: tasks.completed, completedAt: tasks.completedAt, goalId: tasks.goalId })
      .from(tasks)
      // Recent tasks, plus anything still open (for overdue counts).
      .where(and(eq(tasks.userId, userId), or(gte(tasks.dueDate, addDays(today, -13)), gte(tasks.completedAt, since), eq(tasks.completed, false))))
      .limit(2000),
    db
      .select({ title: habits.title, targetDays: habits.targetDays, completedDates: habits.completedDates, createdAt: habits.createdAt })
      .from(habits)
      .where(eq(habits.userId, userId))
      .limit(50),
    db
      .select({ minutes: focusSessions.durationMinutes, startedAt: focusSessions.startedAt, endedAt: focusSessions.endedAt })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, since))),
    db
      .select({ id: goals.id, title: goals.title, deadline: goals.deadline })
      .from(goals)
      .where(and(eq(goals.userId, userId), eq(goals.status, "active")))
      .limit(20),
    getStreakStatusService(userId),
  ]);
  return {
    ...computeWeeklyStats({ tasks: taskRows, habits: habitRows, focus: focusRows, goals: goalRows }, today, tz),
    streak: streak.current,
  };
}

// ─── Today (for the daily briefing) ──────────────────────────────────────────

const PRIORITY_RANK: Record<string, number> = { P1: 1, P2: 2, P3: 3, P4: 4 };

export async function getTodayContext(userId: number, clientTz?: string) {
  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const [openTasks, events, habitRows, recentFocus] = await Promise.all([
    db
      .select({ id: tasks.id, title: tasks.title, priority: tasks.priority, dueDate: tasks.dueDate, dueTime: tasks.dueTime })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.completed, false), lte(tasks.dueDate, today)))
      .limit(200),
    db
      .select({ title: calendarEvents.title, start: calendarEvents.startTime, end: calendarEvents.endTime })
      .from(calendarEvents)
      .where(and(eq(calendarEvents.userId, userId), eq(calendarEvents.date, today)))
      .limit(20),
    db.select({ title: habits.title, targetDays: habits.targetDays, completedDates: habits.completedDates }).from(habits).where(eq(habits.userId, userId)).limit(50),
    db
      .select({ minutes: focusSessions.durationMinutes, startedAt: focusSessions.startedAt })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, daysAgo(30)))),
  ]);

  // Most important first: priority, then overdue, then by time.
  const priorities = [...openTasks]
    .sort(
      (a, b) =>
        (PRIORITY_RANK[a.priority] ?? 4) - (PRIORITY_RANK[b.priority] ?? 4) ||
        a.dueDate.localeCompare(b.dueDate) ||
        (a.dueTime ?? "99").localeCompare(b.dueTime ?? "99"),
    )
    .slice(0, 3)
    .map((t) => ({ id: t.id, title: t.title, priority: t.priority, dueTime: t.dueTime, overdue: t.dueDate < today }));

  const dow = dayOfWeek(today);
  const habitsToday = habitRows
    .filter((h) => (Array.isArray(h.targetDays) ? (h.targetDays as number[]) : [0, 1, 2, 3, 4, 5, 6]).includes(dow))
    .map((h) => ({ title: h.title, done: (Array.isArray(h.completedDates) ? (h.completedDates as string[]) : []).includes(today) }));

  const byBucket = new Map<string, number>();
  for (const f of recentFocus) {
    const k = bucketOf(hourInTimezone(f.startedAt, tz));
    byBucket.set(k, (byBucket.get(k) ?? 0) + f.minutes);
  }
  const bestTime = [...byBucket.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;

  return {
    today,
    tz,
    hour: hourInTimezone(new Date(), tz),
    priorities,
    openCount: openTasks.length,
    overdueCount: openTasks.filter((t) => t.dueDate < today).length,
    events: [...events].sort((a, b) => a.start.localeCompare(b.start)),
    habits: { due: habitsToday.length, done: habitsToday.filter((h) => h.done).length, pending: habitsToday.filter((h) => !h.done).map((h) => h.title).slice(0, 5) },
    bestTime,
  };
}

