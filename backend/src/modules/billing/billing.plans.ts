// What we sell, and who counts as paid. Prices live here (not in the browser):
// the frontend only shows them.

import { env } from "../../config/env.js";
import { DAY_MS } from "../../utils/date.js";

export type PaidPlanId = "pro_monthly" | "pro_yearly";

export const PAID_PLANS: Record<
  PaidPlanId,
  { name: string; pricePaise: number; period: "monthly" | "yearly"; days: number; totalCount: number; razorpayPlanId: () => string }
> = {
  pro_monthly: {
    name: "Monk Pro (monthly)",
    pricePaise: 199_00,
    period: "monthly",
    days: 31,
    totalCount: 120, // Razorpay needs a cap: 10 years of renewals
    razorpayPlanId: () => env.RAZORPAY_PLAN_PRO_MONTHLY,
  },
  pro_yearly: {
    name: "Monk Pro (yearly)",
    pricePaise: 1499_00,
    period: "yearly",
    days: 366,
    totalCount: 10,
    razorpayPlanId: () => env.RAZORPAY_PLAN_PRO_YEARLY,
  },
};

export const isPaidPlanId = (id: string): id is PaidPlanId => id in PAID_PLANS;

/** If a renewal payment is late (Razorpay retries it), keep Pro this many extra days. */
export const RENEWAL_GRACE_MS = 3 * DAY_MS;

/** Statuses that stop renewing: access ends exactly at the end of the paid period. */
const ENDED_STATUSES = new Set(["canceled", "cancelled", "halted", "completed", "expired"]);

/**
 * The plan a user really has right now. Paid plans with an end date fall back
 * to "free" once it has passed (plus grace while renewals are still running).
 * Plans without an end date (granted by an admin) never expire.
 */
export function effectivePlanTier(
  tier: string | null | undefined,
  status: string | null | undefined,
  expiresAt: Date | null | undefined,
  now = Date.now(),
): string {
  if (!tier || tier === "free") return "free";
  if (!expiresAt) return tier;
  const grace = status && ENDED_STATUSES.has(status) ? 0 : RENEWAL_GRACE_MS;
  return expiresAt.getTime() + grace > now ? tier : "free";
}

export const isPaidTier = (tier: string) => tier !== "free";
