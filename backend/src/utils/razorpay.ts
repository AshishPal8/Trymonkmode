import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "../config/env.js";

const API = "https://api.razorpay.com/v1";

export const isRazorpayConfigured = () =>
  !!(env.RAZORPAY_KEY_ID && env.RAZORPAY_KEY_SECRET);

export interface RazorpaySubscription {
  id: string;
  plan_id: string;
  status: string;
  current_start: number | null; // unix seconds
  current_end: number | null;
  ended_at: number | null;
  notes?: Record<string, string>;
}

export interface RazorpayPayment {
  id: string;
  amount: number; // paise
  currency: string;
  status: string;
  method?: string;
}

async function call<T>(
  method: "GET" | "POST",
  path: string,
  body?: unknown,
): Promise<T> {
  const auth = Buffer.from(
    `${env.RAZORPAY_KEY_ID}:${env.RAZORPAY_KEY_SECRET}`,
  ).toString("base64");
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const reason =
      (data as { error?: { description?: string } })?.error?.description ||
      res.statusText;
    throw new Error(`Razorpay ${method} ${path} failed: ${reason}`);
  }
  return data as T;
}

export const razorpay = {
  createSubscription: (
    planId: string,
    totalCount: number,
    notes: Record<string, string>,
  ) =>
    call<RazorpaySubscription>("POST", "/subscriptions", {
      plan_id: planId,
      total_count: totalCount,
      customer_notify: 1,
      notes,
    }),
  getSubscription: (id: string) =>
    call<RazorpaySubscription>("GET", `/subscriptions/${id}`),
  /** Stops renewing; access stays until the end of the paid period. */
  cancelAtPeriodEnd: (id: string) =>
    call<RazorpaySubscription>("POST", `/subscriptions/${id}/cancel`, {
      cancel_at_cycle_end: 1,
    }),
  getPayment: (id: string) => call<RazorpayPayment>("GET", `/payments/${id}`),
  createPlan: (
    period: "monthly" | "yearly",
    name: string,
    amountPaise: number,
  ) =>
    call<{ id: string }>("POST", "/plans", {
      period,
      interval: 1,
      item: { name, amount: amountPaise, currency: "INR" },
    }),
};

// ─── Signatures ──────────────────────────────────────────────────────────────

function hmacMatches(
  secret: string,
  message: string | Buffer,
  signature: string,
): boolean {
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(message).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Checkout success for a subscription: HMAC(payment_id + "|" + subscription_id, key secret). */
export const isValidCheckoutSignature = (
  paymentId: string,
  subscriptionId: string,
  signature: string,
) =>
  hmacMatches(
    env.RAZORPAY_KEY_SECRET,
    `${paymentId}|${subscriptionId}`,
    signature,
  );

/** Webhook: HMAC(raw request body, webhook secret). */
export const isValidWebhookSignature = (rawBody: Buffer, signature: string) =>
  hmacMatches(env.RAZORPAY_WEBHOOK_SECRET, rawBody, signature);
