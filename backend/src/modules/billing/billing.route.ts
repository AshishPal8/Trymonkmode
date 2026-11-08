import express, { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { billingLimiter, webhookLimiter } from "../../middlewares/rateLimit.middleware.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { asyncHandler, currentUserId } from "../../utils/http.js";
import {
  cancelSubscriptionService,
  getBillingConfigService,
  getMyBillingService,
  handleWebhookService,
  subscribeService,
  verifyCheckoutService,
} from "./billing.service.js";

const subscribeSchema = z.object({ planId: z.enum(["pro_monthly", "pro_yearly"]) });
// Exact shapes Razorpay sends back from checkout; anything else is rejected before any work.
const verifySchema = z.object({
  paymentId: z.string().regex(/^pay_[A-Za-z0-9]{6,40}$/, "Invalid payment id"),
  subscriptionId: z.string().regex(/^sub_[A-Za-z0-9]{6,40}$/, "Invalid subscription id"),
  signature: z.string().regex(/^[a-f0-9]{64}$/, "Invalid signature"),
});

const router = Router();

router.get(
  "/config",
  asyncHandler(async (_req, res) => {
    sendResponse({ res, message: "Billing config.", data: getBillingConfigService() });
  }),
);

router.use(authenticate);

router.get(
  "/me",
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Your plan.", data: await getMyBillingService(currentUserId(req)) });
  }),
);

router.post(
  "/subscribe",
  billingLimiter,
  validate({ body: subscribeSchema }),
  asyncHandler(async (req, res) => {
    const data = await subscribeService(currentUserId(req), req.body.planId);
    sendResponse({ res, message: "Subscription started.", data });
  }),
);

router.post(
  "/verify",
  billingLimiter,
  validate({ body: verifySchema }),
  asyncHandler(async (req, res) => {
    const data = await verifyCheckoutService(currentUserId(req), req.body);
    sendResponse({ res, message: "You're on Pro! 🎉", data });
  }),
);

router.post(
  "/cancel",
  billingLimiter,
  asyncHandler(async (req, res) => {
    const data = await cancelSubscriptionService(currentUserId(req));
    sendResponse({ res, message: "Cancelled. Pro stays on until the end of your paid period.", data });
  }),
);

export const billingRoutes = router;

/**
 * Razorpay webhook. Needs the raw body (the signature is over the exact bytes),
 * so it's mounted before the JSON parser in app.ts.
 */
export const billingWebhook = [
  webhookLimiter,
  express.raw({ type: "application/json", limit: "1mb" }),
  asyncHandler(async (req, res) => {
    const result = await handleWebhookService(
      req.body as Buffer,
      String(req.headers["x-razorpay-signature"] || ""),
      String(req.headers["x-razorpay-event-id"] || ""),
    );
    sendResponse({ res, message: "OK", data: result });
  }),
];
