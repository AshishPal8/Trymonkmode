import { and, desc, eq, inArray } from "drizzle-orm";
import { db } from "../../config/db.js";
import { billingEvents, payments, subscriptions, userPlans } from "../../db/schema.js";
import { env } from "../../config/env.js";
import { BadRequestError, NotFoundError, UnauthorizedError } from "../../utils/errors.js";
import { DAY_MS } from "../../utils/date.js";
import {
  isRazorpayConfigured,
  isValidCheckoutSignature,
  isValidWebhookSignature,
  razorpay,
  type RazorpayPayment,
  type RazorpaySubscription,
} from "../../utils/razorpay.js";
import { forgetAuthUser } from "../../middlewares/authCache.js";
import { addToInbox } from "../notifications/notifications.service.js";
import { effectivePlanTier, isPaidPlanId, PAID_PLANS, type PaidPlanId } from "./billing.plans.js";

type SubscriptionRow = typeof subscriptions.$inferSelect;

/** Razorpay statuses that mean "this subscription gives Pro right now". */
const LIVE_STATUSES = ["authenticated", "active", "pending"];

const isPaymentsEnabled = () =>
  isRazorpayConfigured() && Object.values(PAID_PLANS).every((p) => !!p.razorpayPlanId());

const toDate = (unixSeconds: number | null | undefined) => (unixSeconds ? new Date(unixSeconds * 1000) : null);

// ─── Read ────────────────────────────────────────────────────────────────────

/** Public plan info for the upgrade screen. */
export function getBillingConfigService() {
  return {
    enabled: isPaymentsEnabled(),
    plans: (Object.keys(PAID_PLANS) as PaidPlanId[]).map((id) => ({
      id,
      name: PAID_PLANS[id].name,
      price: PAID_PLANS[id].pricePaise / 100,
      period: PAID_PLANS[id].period,
    })),
  };
}

/** My plan, my current subscription and my last 12 payments: 3 parallel queries. */
export async function getMyBillingService(userId: number) {
  const [[plan], [sub], history] = await Promise.all([
    db
      .select({ tier: userPlans.planTier, status: userPlans.planStatus, expiresAt: userPlans.planExpiresAt })
      .from(userPlans)
      .where(eq(userPlans.userId, userId))
      .limit(1),
    db
      .select()
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.status, [...LIVE_STATUSES, "cancelled", "halted"])))
      .orderBy(desc(subscriptions.createdAt))
      .limit(1),
    db
      .select({
        id: payments.razorpayPaymentId,
        amount: payments.amount,
        status: payments.status,
        method: payments.method,
        createdAt: payments.createdAt,
      })
      .from(payments)
      .where(eq(payments.userId, userId))
      .orderBy(desc(payments.createdAt))
      .limit(12),
  ]);

  const tier = effectivePlanTier(plan?.tier, plan?.status, plan?.expiresAt);
  return {
    tier,
    planId: tier === "free" ? null : (sub?.planId ?? null),
    status: tier === "free" ? null : (plan?.status ?? null),
    /** When Pro renews (or ends, if cancelled). Null for plans without an end date. */
    periodEnd: tier === "free" ? null : (plan?.expiresAt ?? null),
    cancelAtPeriodEnd: !!sub?.cancelAtPeriodEnd,
    payments: history.map((p) => ({ ...p, amount: p.amount / 100 })),
  };
}

// ─── Keeping our records in step with Razorpay ───────────────────────────────

/**
 * Saves a subscription's state from Razorpay and updates what the user is
 * entitled to. Called after checkout and for every webhook.
 */
async function syncSubscription(row: SubscriptionRow, sub: RazorpaySubscription) {
  const plan = PAID_PLANS[row.planId as PaidPlanId];
  const currentEnd = toDate(sub.current_end) ?? row.currentEnd ?? new Date(Date.now() + plan.days * DAY_MS);

  await db
    .update(subscriptions)
    .set({ status: sub.status, currentStart: toDate(sub.current_start) ?? row.currentStart, currentEnd, updatedAt: new Date() })
    .where(eq(subscriptions.id, row.id));

  if (LIVE_STATUSES.includes(sub.status)) {
    await setUserPlan(row.userId, "pro", sub.status === "pending" ? "past_due" : row.cancelAtPeriodEnd ? "canceled" : "active", currentEnd);
  } else if (["cancelled", "halted", "completed", "expired"].includes(sub.status)) {
    // Ended: keep Pro until the end of what they paid for, unless another subscription is still live.
    const [other] = await db
      .select({ id: subscriptions.id })
      .from(subscriptions)
      .where(and(eq(subscriptions.userId, row.userId), inArray(subscriptions.status, LIVE_STATUSES)))
      .limit(1);
    if (!other) await setUserPlan(row.userId, "pro", "canceled", currentEnd);
  }
}

async function setUserPlan(userId: number, tier: string, status: string, expiresAt: Date) {
  await db
    .insert(userPlans)
    .values({ userId, planTier: tier, planStatus: status, planExpiresAt: expiresAt })
    .onConflictDoUpdate({
      target: userPlans.userId,
      set: { planTier: tier, planStatus: status, planExpiresAt: expiresAt, updatedAt: new Date() },
    });
  forgetAuthUser(userId); // the new plan applies on their next request
}

async function recordPayment(userId: number, subscriptionId: string | null, p: RazorpayPayment) {
  await db
    .insert(payments)
    .values({
      userId,
      razorpayPaymentId: p.id,
      razorpaySubscriptionId: subscriptionId,
      amount: p.amount,
      currency: p.currency,
      status: p.status,
      method: p.method ?? null,
    })
    .onConflictDoUpdate({ target: payments.razorpayPaymentId, set: { status: p.status } });
}

// ─── Actions ─────────────────────────────────────────────────────────────────

/** Starts a Razorpay subscription; the browser then opens checkout with its id. */
export async function subscribeService(userId: number, planId: string) {
  if (!isPaymentsEnabled()) throw new BadRequestError("Payments aren't open yet.");
  if (!isPaidPlanId(planId)) throw new BadRequestError("Unknown plan.");

  const current = await getMyBillingService(userId);
  if (current.tier !== "free" && !current.cancelAtPeriodEnd) {
    throw new BadRequestError("You're already on Pro.");
  }

  const plan = PAID_PLANS[planId];
  const sub = await razorpay.createSubscription(plan.razorpayPlanId(), plan.totalCount, { userId: String(userId), planId });
  await db.insert(subscriptions).values({ userId, razorpaySubscriptionId: sub.id, planId, status: sub.status });

  return {
    subscriptionId: sub.id,
    keyId: env.RAZORPAY_KEY_ID,
    planId,
    name: plan.name,
    amount: plan.pricePaise / 100,
  };
}

/**
 * Called by the browser after checkout succeeds. The signature proves Razorpay
 * sent it; we then read the subscription and payment from Razorpay itself.
 */
export async function verifyCheckoutService(
  userId: number,
  input: { paymentId: string; subscriptionId: string; signature: string },
) {
  if (!isValidCheckoutSignature(input.paymentId, input.subscriptionId, input.signature)) {
    throw new BadRequestError("Payment couldn't be verified.");
  }
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.razorpaySubscriptionId, input.subscriptionId), eq(subscriptions.userId, userId)))
    .limit(1);
  if (!row) throw new NotFoundError("Subscription not found.");

  const [sub, payment] = await Promise.all([
    razorpay.getSubscription(input.subscriptionId),
    razorpay.getPayment(input.paymentId),
  ]);
  await Promise.all([syncSubscription(row, sub), recordPayment(userId, row.razorpaySubscriptionId, payment)]);

  addToInbox(userId, {
    title: "🎉 Welcome to Monk Pro",
    body: "Thanks for supporting TryMonkMode. Your Pro features are on.",
    data: { moduleId: "dashboard" },
  });
  return getMyBillingService(userId);
}

/** Stops renewing. Pro stays on until the end of the paid period. */
export async function cancelSubscriptionService(userId: number) {
  const [row] = await db
    .select()
    .from(subscriptions)
    .where(and(eq(subscriptions.userId, userId), inArray(subscriptions.status, LIVE_STATUSES)))
    .orderBy(desc(subscriptions.createdAt))
    .limit(1);
  if (!row) throw new BadRequestError("You don't have a plan to cancel.");
  if (row.cancelAtPeriodEnd) return getMyBillingService(userId);

  const sub = await razorpay.cancelAtPeriodEnd(row.razorpaySubscriptionId);
  const updated = { ...row, cancelAtPeriodEnd: true };
  await db.update(subscriptions).set({ cancelAtPeriodEnd: true, updatedAt: new Date() }).where(eq(subscriptions.id, row.id));
  await syncSubscription(updated, sub);
  return getMyBillingService(userId);
}

// ─── Webhook ─────────────────────────────────────────────────────────────────

interface WebhookBody {
  event: string;
  payload: {
    subscription?: { entity: RazorpaySubscription };
    payment?: { entity: RazorpayPayment };
  };
}

/**
 * Razorpay tells us about renewals, failures and cancellations here.
 * Checked with the webhook secret, and each event is handled only once.
 */
export async function handleWebhookService(rawBody: Buffer, signature: string, eventId: string) {
  if (!isValidWebhookSignature(rawBody, signature)) throw new UnauthorizedError("Invalid webhook signature.");

  const body = JSON.parse(rawBody.toString("utf8")) as WebhookBody;
  const id = eventId || `${body.event}:${body.payload.payment?.entity.id ?? body.payload.subscription?.entity.id}`;

  const fresh = await db
    .insert(billingEvents)
    .values({ eventId: id, type: body.event, payload: body })
    .onConflictDoNothing()
    .returning({ id: billingEvents.id });
  if (fresh.length === 0) return { handled: false, reason: "duplicate" };

  const sub = body.payload.subscription?.entity;
  if (!sub) return { handled: false, reason: "not a subscription event" };

  const [row] = await db
    .select()
    .from(subscriptions)
    .where(eq(subscriptions.razorpaySubscriptionId, sub.id))
    .limit(1);
  if (!row) return { handled: false, reason: "unknown subscription" };

  await syncSubscription(row, sub);
  const payment = body.payload.payment?.entity;
  if (payment) await recordPayment(row.userId, sub.id, payment);

  if (body.event === "subscription.halted") {
    addToInbox(row.userId, {
      title: "Your Pro renewal didn't go through",
      body: "We couldn't charge your payment method. Update it from Billing to keep Pro.",
      data: { moduleId: "dashboard" },
    });
  }
  return { handled: true };
}
