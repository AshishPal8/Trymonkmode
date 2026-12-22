// What each plan can do (non-AI limits). AI credits live in the AI config,
// so admins can tune them from the admin portal.
//
// Limits only block creating NEW items. Users who already have more (from
// before the limit existed, or after Pro ended) keep everything.

import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import { db } from "../../config/db.js";
import { goals, groups, habits, tasks } from "../../db/schema.js";
import { UpgradeRequiredError } from "../../utils/errors.js";
import { MAX_GROUPS_PER_USER } from "../groups/group.rules.js";
import { isPaidTier } from "./billing.plans.js";

export type LimitKey = "activeGoals" | "habits" | "ownedGroups" | "recurringTasks";

type Limits = Record<LimitKey, number>;

export const PLAN_LIMITS: { free: Limits; pro: Limits } = {
  free: { activeGoals: 3, habits: 5, ownedGroups: 1, recurringTasks: 3 },
  pro: { activeGoals: Infinity, habits: Infinity, ownedGroups: MAX_GROUPS_PER_USER, recurringTasks: Infinity },
};

const LIMIT_LABEL: Record<LimitKey, string> = {
  activeGoals: "active goals",
  habits: "habits",
  ownedGroups: "groups you own",
  recurringTasks: "repeating tasks",
};

export const limitsFor = (tier: string): Limits => (isPaidTier(tier) ? PLAN_LIMITS.pro : PLAN_LIMITS.free);

const count = async (query: Promise<{ n: number }[]>) => (await query)[0]?.n ?? 0;

const COUNTERS: Record<LimitKey, (userId: number) => Promise<number>> = {
  activeGoals: (userId) =>
    count(
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(goals)
        .where(and(eq(goals.userId, userId), inArray(goals.status, ["active", "paused"]))),
    ),
  habits: (userId) => count(db.select({ n: sql<number>`count(*)::int` }).from(habits).where(eq(habits.userId, userId))),
  ownedGroups: (userId) => count(db.select({ n: sql<number>`count(*)::int` }).from(groups).where(eq(groups.ownerId, userId))),
  // Open repeating tasks (each series has one open task at a time).
  recurringTasks: (userId) =>
    count(
      db
        .select({ n: sql<number>`count(*)::int` })
        .from(tasks)
        .where(and(eq(tasks.userId, userId), eq(tasks.completed, false), isNotNull(tasks.recurrence))),
    ),
};

/** Throws UPGRADE_REQUIRED if adding one more would go over the plan's limit. */
export async function assertCanAdd(user: { userId: number; planTier: string }, key: LimitKey) {
  const limit = limitsFor(user.planTier)[key];
  if (limit === Infinity) return;
  const current = await COUNTERS[key](user.userId);
  if (current < limit) return;
  if (isPaidTier(user.planTier)) {
    throw new UpgradeRequiredError(`You can have up to ${limit} ${LIMIT_LABEL[key]}.`);
  }
  throw new UpgradeRequiredError(
    `Free plan allows ${limit} ${LIMIT_LABEL[key]}. Upgrade to Monk Pro for more.`,
  );
}
