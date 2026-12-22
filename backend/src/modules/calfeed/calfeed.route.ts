import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { publicReadLimiter } from "../../middlewares/rateLimit.middleware.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { asyncHandler, currentUserId } from "../../utils/http.js";
import { buildFeedService, disableFeedService, enableFeedService } from "./calfeed.service.js";

/** Signed-in: turn the private feed link on (or make a new one) / off. */
export const calendarFeedSettingsRoutes = Router()
  .use(authenticate)
  .post("/", asyncHandler(async (req, res) => sendResponse({ res, message: "Calendar link ready.", data: await enableFeedService(currentUserId(req), req.user!.planTier) })))
  .delete("/", asyncHandler(async (req, res) => sendResponse({ res, message: "Calendar link turned off.", data: await disableFeedService(currentUserId(req)) })));

/** Public, read by calendar apps: GET /api/v1/calendar-feed/<token>.ics */
export const calendarFeedPublicRoutes = Router().get(
  "/:file",
  publicReadLimiter,
  asyncHandler(async (req, res) => {
    const token = String(req.params.file).replace(/\.ics$/, "");
    const ics = await buildFeedService(token);
    res.setHeader("Content-Type", "text/calendar; charset=utf-8");
    res.setHeader("Content-Disposition", 'inline; filename="trymonkmode.ics"');
    res.setHeader("Cache-Control", "private, max-age=900");
    res.send(ics);
  }),
);
