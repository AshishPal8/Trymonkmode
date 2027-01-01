// AI credits: how many a user has, and the reserve → finish cycle every AI
// call goes through.
//
//  - Free: a one-time trial allowance (counts all usage ever).
//  - Pro: a monthly allowance, reset on the 1st (India time).
//  - Admin grants add to the allowance of the period they were given in.
//
// Credits are reserved BEFORE the AI call, under a per-user lock, so firing
// 10 requests at once can't spend more than the balance. A failed call is
// set to 0 credits, so the user gets them back.

import { and, eq, gte, or, sql } from "drizzle-orm";
import { db } from "../../config/db.js";
import { aiCreditGrants, aiUsage } from "../../db/schema.js";
import { OutOfCreditsError } from "../../utils/errors.js";
import { isPaidTier } from "../billing/billing.plans.js";
import { estimateCostMicroUsd, getAiConfig, type AiConfig } from "./ai.config.js";

/** A pending row older than this is a crashed call: it stops holding credits. */
// Long enough for a streamed answer with one retry (2 × 90s timeout).
const PENDING_HOLD_MS = 5 * 60 * 1000;
const LOCK_NAMESPACE = 7311; // any fixed number; keeps our advisory locks apart from others

const IST_OFFSET = "+05:30";

function monthStartIst(now = new Date()): { start: Date; next: Date } {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" })
    .format(now)
    .split("-")
    .map(Number);
  const pad = (n: number) => String(n).padStart(2, "0");
  const start = new Date(`${y}-${pad(m)}-01T00:00:00${IST_OFFSET}`);
  const next = m === 12 ? new Date(`${y + 1}-01-01T00:00:00${IST_OFFSET}`) : new Date(`${y}-${pad(m + 1)}-01T00:00:00${IST_OFFSET}`);
  return { start, next };
}

export type CreditBalance = {
  allowance: number;
  used: number;
  remaining: number;
  /** True for Free users: the credits are a one-time trial. */
  isTrial: boolean;
  /** When Pro credits reset; null for the Free trial. */
  resetsAt: string | null;
};

type Db = Pick<typeof db, "select">;

async function balanceWith(conn: Db, userId: number, planTier: string, config: AiConfig): Promise<CreditBalance> {
  const paid = isPaidTier(planTier);
  const period = paid ? monthStartIst() : null;
  const since = period?.start ?? new Date(0);
  const holdSince = new Date(Date.now() - PENDING_HOLD_MS);

  const [[usedRow], [grantRow]] = await Promise.all([
    conn
      .select({ n: sql<number>`coalesce(sum(${aiUsage.credits}), 0)::int` })
      .from(aiUsage)
      .where(
        and(
          eq(aiUsage.userId, userId),
          gte(aiUsage.createdAt, since),
          or(eq(aiUsage.status, "success"), and(eq(aiUsage.status, "pending"), gte(aiUsage.createdAt, holdSince))),
        ),
      ),
    conn
      .select({ n: sql<number>`coalesce(sum(${aiCreditGrants.credits}), 0)::int` })
      .from(aiCreditGrants)
      .where(and(eq(aiCreditGrants.userId, userId), gte(aiCreditGrants.createdAt, since))),
  ]);

  const allowance = Math.max(0, (paid ? config.credits.proMonthly : config.credits.freeTrial) + (grantRow?.n ?? 0));
  const used = usedRow?.n ?? 0;
  return {
    allowance,
    used,
    remaining: Math.max(0, allowance - used),
    isTrial: !paid,
    resetsAt: period ? period.next.toISOString() : null,
  };
}

export async function getCreditBalance(userId: number, planTier: string): Promise<CreditBalance> {
  return balanceWith(db, userId, planTier, await getAiConfig());
}

/** Holds `credits` for a call. Returns the usage row id, or throws if the balance is too low. */
export async function reserveCredits(opts: {
  userId: number;
  planTier: string;
  feature: string;
  model: string;
  credits: number;
  config: AiConfig;
}): Promise<number> {
  return db.transaction(async (tx) => {
    // One reservation per user at a time.
    await tx.execute(sql`select pg_advisory_xact_lock(${LOCK_NAMESPACE}, ${opts.userId})`);
    const balance = await balanceWith(tx, opts.userId, opts.planTier, opts.config);
    if (balance.remaining < opts.credits) {
      throw new OutOfCreditsError(
        balance.isTrial
          ? "You've used your free AI credits. Upgrade to Monk Pro for 300 credits every month."
          : `Not enough AI credits (${balance.remaining} left, this needs ${opts.credits}). They reset on the 1st.`,
        balance.isTrial,
      );
    }
    const [row] = await tx
      .insert(aiUsage)
      .values({ userId: opts.userId, feature: opts.feature, model: opts.model, credits: opts.credits, status: "pending" })
      .returning({ id: aiUsage.id });
    return row.id;
  });
}

/** Records how the call went. A failed call costs 0 credits. */
export async function finishUsage(
  usageId: number,
  config: AiConfig,
  outcome: { ok: boolean; model?: string; inputTokens: number; outputTokens: number; latencyMs: number; error?: string },
) {
  await db
    .update(aiUsage)
    .set({
      status: outcome.ok ? "success" : "failed",
      ...(outcome.model ? { model: outcome.model } : {}),
      ...(outcome.ok ? {} : { credits: 0 }),
      inputTokens: outcome.inputTokens,
      outputTokens: outcome.outputTokens,
      costMicroUsd: estimateCostMicroUsd(config, outcome.inputTokens, outcome.outputTokens),
      latencyMs: outcome.latencyMs,
      error: outcome.error?.slice(0, 200) ?? null,
    })
    .where(eq(aiUsage.id, usageId));
}
