import { and, eq, gte, sql } from "drizzle-orm";
import { db } from "../config/db.js";
import { goals, tasks, users } from "../db/schema.js";

/** XP rewards, in one place so they're easy to tune. */
export const XP = {
  taskCreated: 10,
  taskCompleted: 25,
  habitCheckIn: 15,
  journalEntry: 40,
  goalCreated: 30,
  goalFinished: 100,
  milestoneDone: 25,
  focusPerMinute: 2,
  weeklyConsistency: 100,
  referral: 100, // both people, when a brand-new account joins through an invite link
} as const;

/**
 * Creating things earns XP only for the first few a day, so a script that
 * creates (and deletes) thousands of tasks can't climb the leaderboard.
 */
export const DAILY_CREATE_XP_CAP = { tasks: 30, goals: 5 } as const;

/**
 * Level from total XP. Level 1 → 2 takes 1,000 XP, and each level after
 * needs 30% more than the one before (1,300, 1,690, ...).
 */
export function levelForXp(xp: number) {
  let level = 1;
  let start = 0;
  let need = 1000;
  while (xp >= start + need && level < 500) {
    start += need;
    level++;
    need = Math.floor(1000 * Math.pow(1.3, level - 1));
  }
  return { level, levelStartXp: start, nextLevelXp: start + need };
}

/** Adds XP to a user in one atomic update, and keeps their level in step. */
export async function addXp(userId: number, amount: number): Promise<void> {
  if (amount <= 0) return;
  const [row] = await db
    .update(users)
    .set({ xp: sql`${users.xp} + ${amount}` })
    .where(eq(users.id, userId))
    .returning({ xp: users.xp, level: users.level });
  if (!row) return;
  const { level } = levelForXp(row.xp);
  if (level !== row.level) await db.update(users).set({ level }).where(eq(users.id, userId));
}

/** Takes XP back (e.g. a task marked done, then undone), never below 0. */
export async function removeXp(userId: number, amount: number): Promise<void> {
  if (amount <= 0) return;
  const [row] = await db
    .update(users)
    .set({ xp: sql`greatest(0, ${users.xp} - ${amount})` })
    .where(eq(users.id, userId))
    .returning({ xp: users.xp, level: users.level });
  if (!row) return;
  const { level } = levelForXp(row.xp);
  if (level !== row.level) await db.update(users).set({ level }).where(eq(users.id, userId));
}

/**
 * How many of `justCreated` new rows still earn creation XP today (call it
 * after inserting them). Counts the user's rows from the last 24 hours.
 */
export async function creationsEarningXp(kind: keyof typeof DAILY_CREATE_XP_CAP, userId: number, justCreated: number): Promise<number> {
  if (justCreated <= 0) return 0;
  const table = kind === "tasks" ? tasks : goals;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const [row] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(table)
    .where(and(eq(table.userId, userId), gte(table.createdAt, since)));
  const before = Math.max(0, (row?.n ?? 0) - justCreated);
  return Math.max(0, Math.min(justCreated, DAILY_CREATE_XP_CAP[kind] - before));
}
