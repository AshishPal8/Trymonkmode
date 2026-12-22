// Admin view of AI: monthly usage and cost, per-user usage, credit grants,
// settings, and a test call to check the key and model work.

import { and, desc, eq, gte, ilike, isNull, lt, ne, or, sql } from "drizzle-orm";
import { db } from "../../config/db.js";
import { aiCreditGrants, aiUsage, userPlans, users } from "../../db/schema.js";
import { NotFoundError } from "../../utils/errors.js";
import { effectivePlanTier } from "../billing/billing.plans.js";
import { AI_FEATURES, getAiConfig, type AiConfig } from "./ai.config.js";
import { getCreditBalance } from "./ai.credits.js";
import { runAiFeature, type AiUser } from "./ai.run.js";
import { generateText, isAiConfigured } from "./provider/gemini.js";

const IST = "Asia/Kolkata";

/** "2026-11" → that month in India time. Defaults to this month. */
export function monthRange(month?: string) {
  const now = new Intl.DateTimeFormat("en-CA", { timeZone: IST, year: "numeric", month: "2-digit" }).format(new Date());
  const [y, m] = (month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : now.slice(0, 7)).split("-").map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const start = new Date(`${y}-${pad(m)}-01T00:00:00+05:30`);
  const end = m === 12 ? new Date(`${y + 1}-01-01T00:00:00+05:30`) : new Date(`${y}-${pad(m + 1)}-01T00:00:00+05:30`);
  return { month: `${y}-${pad(m)}`, start, end };
}

const inRange = (start: Date, end: Date) => and(gte(aiUsage.createdAt, start), lt(aiUsage.createdAt, end));

const sums = {
  calls: sql<number>`count(*)::int`,
  failed: sql<number>`count(*) filter (where ${aiUsage.status} = 'failed')::int`,
  credits: sql<number>`coalesce(sum(${aiUsage.credits}) filter (where ${aiUsage.status} = 'success'), 0)::int`,
  inputTokens: sql<number>`coalesce(sum(${aiUsage.inputTokens}), 0)::bigint`,
  outputTokens: sql<number>`coalesce(sum(${aiUsage.outputTokens}), 0)::bigint`,
  costMicroUsd: sql<number>`coalesce(sum(${aiUsage.costMicroUsd}), 0)::bigint`,
};

const toInr = (config: AiConfig, microUsd: number) => Math.round((Number(microUsd) / 1e6) * config.pricing.inrPerUsd * 100) / 100;

export async function getAiStatsService(month?: string) {
  const config = await getAiConfig();
  const range = monthRange(month);
  const where = inRange(range.start, range.end);

  const [[totals], byFeature, byDay, byModel, [proRow]] = await Promise.all([
    db
      .select({ ...sums, users: sql<number>`count(distinct ${aiUsage.userId})::int`, avgLatencyMs: sql<number>`coalesce(avg(${aiUsage.latencyMs}) filter (where ${aiUsage.status} = 'success'), 0)::int` })
      .from(aiUsage)
      .where(where),
    db
      .select({ feature: aiUsage.feature, ...sums, avgLatencyMs: sql<number>`coalesce(avg(${aiUsage.latencyMs}) filter (where ${aiUsage.status} = 'success'), 0)::int` })
      .from(aiUsage)
      .where(where)
      .groupBy(aiUsage.feature)
      .orderBy(desc(sums.credits)),
    db
      .select({ day: sql<string>`to_char(${aiUsage.createdAt} at time zone ${IST}, 'YYYY-MM-DD')`, ...sums })
      .from(aiUsage)
      .where(where)
      .groupBy(sql`1`)
      .orderBy(sql`1`),
    db.select({ model: aiUsage.model, ...sums }).from(aiUsage).where(where).groupBy(aiUsage.model),
    // Paid users right now: how many credits we've handed out this month.
    db
      .select({ n: sql<number>`count(*)::int` })
      .from(userPlans)
      .where(and(ne(userPlans.planTier, "free"), or(isNull(userPlans.planExpiresAt), gte(userPlans.planExpiresAt, new Date())))),
  ]);

  const withCost = <T extends { costMicroUsd: number; inputTokens: number; outputTokens: number }>(row: T) => ({
    ...row,
    inputTokens: Number(row.inputTokens),
    outputTokens: Number(row.outputTokens),
    costMicroUsd: Number(row.costMicroUsd),
    costInr: toInr(config, row.costMicroUsd),
  });

  const paidUsers = proRow?.n ?? 0;
  return {
    month: range.month,
    configured: isAiConfigured(),
    enabled: config.enabled,
    totals: withCost(totals),
    paidUsers,
    creditsIssued: paidUsers * config.credits.proMonthly,
    byFeature: byFeature.map((r) => ({ ...withCost(r), label: AI_FEATURES[r.feature as keyof typeof AI_FEATURES]?.label ?? r.feature })),
    byDay: byDay.map(withCost),
    byModel: byModel.map(withCost),
  };
}

export async function listAiUsersService(opts: { month?: string; q?: string; limit: number }) {
  const config = await getAiConfig();
  const range = monthRange(opts.month);
  const search = opts.q?.trim();

  const rows = await db
    .select({
      userId: users.id,
      name: users.name,
      email: users.email,
      planTier: userPlans.planTier,
      planStatus: userPlans.planStatus,
      planExpiresAt: userPlans.planExpiresAt,
      ...sums,
      lastUsedAt: sql<Date>`max(${aiUsage.createdAt})`,
    })
    .from(aiUsage)
    .innerJoin(users, eq(users.id, aiUsage.userId))
    .leftJoin(userPlans, eq(userPlans.userId, users.id))
    .where(and(inRange(range.start, range.end), search ? or(ilike(users.email, `%${search}%`), ilike(users.name, `%${search}%`)) : undefined))
    .groupBy(users.id, userPlans.planTier, userPlans.planStatus, userPlans.planExpiresAt)
    .orderBy(desc(sums.credits), desc(sql`max(${aiUsage.createdAt})`))
    .limit(opts.limit);

  return {
    month: range.month,
    users: rows.map(({ planStatus, planExpiresAt, ...r }) => ({
      ...r,
      planTier: effectivePlanTier(r.planTier, planStatus, planExpiresAt),
      inputTokens: Number(r.inputTokens),
      outputTokens: Number(r.outputTokens),
      costMicroUsd: Number(r.costMicroUsd),
      costInr: toInr(config, r.costMicroUsd),
    })),
  };
}

/** One user's balance, recent calls and grants. */
export async function getAiUserDetailService(userId: number) {
  const [user] = await db
    .select({ id: users.id, name: users.name, email: users.email, planTier: userPlans.planTier, planStatus: userPlans.planStatus, planExpiresAt: userPlans.planExpiresAt })
    .from(users)
    .leftJoin(userPlans, eq(userPlans.userId, users.id))
    .where(eq(users.id, userId))
    .limit(1);
  if (!user) throw new NotFoundError("User not found.");
  const planTier = effectivePlanTier(user.planTier, user.planStatus, user.planExpiresAt);

  const [balance, recent, grants] = await Promise.all([
    getCreditBalance(userId, planTier),
    db
      .select({
        id: aiUsage.id,
        feature: aiUsage.feature,
        model: aiUsage.model,
        status: aiUsage.status,
        credits: aiUsage.credits,
        inputTokens: aiUsage.inputTokens,
        outputTokens: aiUsage.outputTokens,
        latencyMs: aiUsage.latencyMs,
        error: aiUsage.error,
        createdAt: aiUsage.createdAt,
      })
      .from(aiUsage)
      .where(eq(aiUsage.userId, userId))
      .orderBy(desc(aiUsage.createdAt))
      .limit(25),
    db
      .select({ id: aiCreditGrants.id, credits: aiCreditGrants.credits, reason: aiCreditGrants.reason, createdAt: aiCreditGrants.createdAt })
      .from(aiCreditGrants)
      .where(eq(aiCreditGrants.userId, userId))
      .orderBy(desc(aiCreditGrants.createdAt))
      .limit(10),
  ]);

  return { user: { id: user.id, name: user.name, email: user.email, planTier }, balance, recent, grants };
}

/** Give (or take back, with a negative number) credits for the current period. */
export async function grantCreditsService(adminId: number, input: { userId: number; credits: number; reason: string }) {
  const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.id, input.userId)).limit(1);
  if (!exists) throw new NotFoundError("User not found.");
  await db.insert(aiCreditGrants).values({ ...input, grantedBy: adminId });
  return getAiUserDetailService(input.userId);
}

/** A tiny real call, to check the API key and model names work. Costs 0 credits. */
export async function testAiService(admin: AiUser, input: { prompt: string; model: "fast" | "smart" }) {
  const config = await getAiConfig();
  const model = config.models[input.model];
  const result = await runAiFeature(admin, "admin_test", ({ fallbackModel }) =>
    generateText({
      model,
      fallbackModel,
      system: "You are a test endpoint for an admin. Reply in one or two short sentences.",
      prompt: input.prompt,
      maxOutputTokens: 512,
      thinking: "low",
    }),
  );
  return { reply: result.data, model: result.model };
}
