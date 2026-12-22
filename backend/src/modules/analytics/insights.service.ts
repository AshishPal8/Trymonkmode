// Advanced analytics (Pro): the last 12 months, all counted in the database
// (GROUP BY) in the user's timezone, so it stays fast with years of data.

import { and, eq, gte, isNotNull, sql, type AnyColumn } from "drizzle-orm";
import { db } from "../../config/db.js";
import { focusSessions, habits, journalEntries, tasks, users } from "../../db/schema.js";
import { levelForXp, XP } from "../../utils/xp.js";
import { dayInTimezone } from "../../utils/date.js";
import { isPaidTier } from "../billing/billing.plans.js";
import { loadUserTimezone } from "../ai/stats.js";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** The last 12 months, oldest first: ["2025-12", ..., "2026-11"]. */
export function lastMonths(today: string, count = 12) {
  let [y, m] = today.slice(0, 7).split("-").map(Number);
  const out: string[] = [];
  for (let i = 0; i < count; i++) {
    out.unshift(`${y}-${String(m).padStart(2, "0")}`);
    m--;
    if (m === 0) { m = 12; y--; }
  }
  return out;
}

export async function getInsightsService(userId: number, planTier: string, clientTz?: string) {
  if (!isPaidTier(planTier)) return { locked: true as const };

  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const months = lastMonths(today);
  const fromDay = `${months[0]}-01`;
  // Start of that month in the user's timezone, as a timestamp.
  const from = sql`(${fromDay}::date)::timestamp at time zone ${tz}`;
  const local = (col: AnyColumn) => sql`(${col} at time zone ${tz})`;
  const monthOf = (col: AnyColumn) => sql<string>`to_char(${local(col)}, 'YYYY-MM')`;

  const [focusByMonth, tasksByMonth, journalByMonth, byTag, byWeekday, byHour, [allTime], habitRows] = await Promise.all([
    db
      .select({ month: monthOf(focusSessions.endedAt), minutes: sql<number>`sum(${focusSessions.durationMinutes})::int`, sessions: sql<number>`count(*)::int` })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, from)))
      .groupBy(sql`1`),
    db
      .select({ month: monthOf(tasks.completedAt), done: sql<number>`count(*)::int` })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.completed, true), isNotNull(tasks.completedAt), gte(tasks.completedAt, from)))
      .groupBy(sql`1`),
    db
      .select({ month: sql<string>`to_char(${journalEntries.date}, 'YYYY-MM')`, entries: sql<number>`count(*)::int` })
      .from(journalEntries)
      .where(and(eq(journalEntries.userId, userId), gte(journalEntries.date, fromDay)))
      .groupBy(sql`1`),
    db
      .select({ tag: focusSessions.tag, minutes: sql<number>`sum(${focusSessions.durationMinutes})::int` })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, from)))
      .groupBy(focusSessions.tag)
      .orderBy(sql`2 desc`)
      .limit(8),
    db
      .select({ dow: sql<number>`extract(dow from ${local(focusSessions.startedAt)})::int`, minutes: sql<number>`sum(${focusSessions.durationMinutes})::int` })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, from)))
      .groupBy(sql`1`),
    db
      .select({ hour: sql<number>`extract(hour from ${local(focusSessions.startedAt)})::int`, minutes: sql<number>`sum(${focusSessions.durationMinutes})::int` })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, from)))
      .groupBy(sql`1`),
    db
      .select({ minutes: sql<number>`coalesce(sum(${focusSessions.durationMinutes}), 0)::int`, sessions: sql<number>`count(*)::int`, since: sql<string | null>`min(${focusSessions.startedAt})` })
      .from(focusSessions)
      .where(eq(focusSessions.userId, userId)),
    db.select({ completedDates: habits.completedDates }).from(habits).where(eq(habits.userId, userId)).limit(100),
  ]);

  const habitChecks = new Map<string, number>();
  for (const h of habitRows) {
    for (const d of Array.isArray(h.completedDates) ? (h.completedDates as string[]) : []) {
      const m = d.slice(0, 7);
      if (m >= months[0]) habitChecks.set(m, (habitChecks.get(m) ?? 0) + 1);
    }
  }
  const pick = <T extends { month: string }>(rows: T[]) => new Map(rows.map((r) => [r.month, r]));
  const f = pick(focusByMonth), t = pick(tasksByMonth), j = pick(journalByMonth);

  const monthly = months.map((month) => ({
    month,
    focusMinutes: f.get(month)?.minutes ?? 0,
    sessions: f.get(month)?.sessions ?? 0,
    tasksDone: t.get(month)?.done ?? 0,
    habitChecks: habitChecks.get(month) ?? 0,
    journalEntries: j.get(month)?.entries ?? 0,
  }));
  const thisMonth = monthly[11];
  const lastMonth = monthly[10];
  const best = [...monthly].sort((a, b) => b.focusMinutes - a.focusMinutes)[0];
  const tagTotal = byTag.reduce((n, r) => n + r.minutes, 0);

  return {
    locked: false as const,
    months: monthly,
    thisMonth,
    lastMonth,
    bestMonth: best && best.focusMinutes > 0 ? { month: best.month, focusMinutes: best.focusMinutes } : null,
    byTag: byTag.map((r) => ({ tag: r.tag, minutes: r.minutes, pct: tagTotal ? Math.round((r.minutes / tagTotal) * 100) : 0 })),
    byWeekday: WEEKDAYS.map((day, i) => ({ day, minutes: byWeekday.find((r) => r.dow === i)?.minutes ?? 0 })),
    byHour: Array.from({ length: 24 }, (_, hour) => ({ hour, minutes: byHour.find((r) => r.hour === hour)?.minutes ?? 0 })),
    allTime: { focusMinutes: allTime?.minutes ?? 0, sessions: allTime?.sessions ?? 0, since: allTime?.since ?? null },
  };
}

// ─── Level journey (Pro) ─────────────────────────────────────────────────────

/**
 * XP earned per month, worked out from real activity (finished tasks, focus
 * minutes, habit check-ins, journal entries) with the same XP values the app
 * gives, plus active days per month and the level at the end of each month.
 */
export async function getLevelJourneyService(userId: number, planTier: string, clientTz?: string) {
  if (!isPaidTier(planTier)) return { locked: true as const };
  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const months = lastMonths(today);
  const fromDay = `${months[0]}-01`;
  const from = sql`(${fromDay}::date)::timestamp at time zone ${tz}`;
  const dayOf = (col: AnyColumn) => sql<string>`to_char(${col} at time zone ${tz}, 'YYYY-MM-DD')`;

  const [taskDays, focusDays, journalDays, habitRows, [me]] = await Promise.all([
    db
      .select({ day: dayOf(tasks.completedAt), n: sql<number>`count(*)::int` })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), eq(tasks.completed, true), isNotNull(tasks.completedAt), gte(tasks.completedAt, from)))
      .groupBy(sql`1`),
    db
      .select({ day: dayOf(focusSessions.endedAt), minutes: sql<number>`sum(${focusSessions.durationMinutes})::int` })
      .from(focusSessions)
      .where(and(eq(focusSessions.userId, userId), gte(focusSessions.endedAt, from)))
      .groupBy(sql`1`),
    db
      .select({ day: sql<string>`to_char(${journalEntries.date}, 'YYYY-MM-DD')`, n: sql<number>`count(*)::int` })
      .from(journalEntries)
      .where(and(eq(journalEntries.userId, userId), gte(journalEntries.date, fromDay)))
      .groupBy(sql`1`),
    db.select({ completedDates: habits.completedDates }).from(habits).where(eq(habits.userId, userId)).limit(100),
    db.select({ xp: users.xp }).from(users).where(eq(users.id, userId)).limit(1),
  ]);

  const xpByMonth = new Map<string, number>();
  const activeDays = new Map<string, Set<string>>();
  const add = (day: string, xp: number) => {
    const m = day.slice(0, 7);
    xpByMonth.set(m, (xpByMonth.get(m) ?? 0) + xp);
    if (!activeDays.has(m)) activeDays.set(m, new Set());
    activeDays.get(m)!.add(day);
  };
  for (const r of taskDays) add(r.day, r.n * XP.taskCompleted);
  for (const r of focusDays) add(r.day, r.minutes * XP.focusPerMinute);
  for (const r of journalDays) add(r.day, r.n * XP.journalEntry);
  for (const h of habitRows) {
    for (const d of Array.isArray(h.completedDates) ? (h.completedDates as string[]) : []) if (d >= fromDay) add(d, XP.habitCheckIn);
  }

  // Walk back from today's real XP to get the XP (and level) at each month's end.
  const totalNow = me?.xp ?? 0;
  let after = 0;
  const rows = [...months].reverse().map((month) => {
    const xpEnd = Math.max(0, totalNow - after);
    after += xpByMonth.get(month) ?? 0;
    return { month, xp: xpByMonth.get(month) ?? 0, activeDays: activeDays.get(month)?.size ?? 0, levelAtEnd: levelForXp(xpEnd).level };
  }).reverse();

  const now = levelForXp(totalNow);
  const best = [...rows].sort((a, b) => b.xp - a.xp)[0];
  const daysThisMonth = Number(today.slice(8, 10));
  return {
    locked: false as const,
    months: rows,
    totalXp: totalNow,
    level: now.level,
    levelStartXp: now.levelStartXp,
    nextLevelXp: now.nextLevelXp,
    bestMonth: best && best.xp > 0 ? { month: best.month, xp: best.xp } : null,
    consistencyThisMonthPct: Math.round(((rows[11]?.activeDays ?? 0) / Math.max(1, daysThisMonth)) * 100),
    levelsGainedThisYear: now.level - (rows[0] ? levelForXp(Math.max(0, totalNow - rows.reduce((n, r) => n + r.xp, 0))).level : now.level),
  };
}
