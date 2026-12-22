import { Router } from "express";
import { getAnalyticsHandler } from "./analytics.controller.js";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { asyncHandler, currentUserId } from "../../utils/http.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { getInsightsService, getLevelJourneyService } from "./insights.service.js";

const router = Router();

router.use(authenticate);

router.get("/", getAnalyticsHandler);

/** 12-month insights (Pro). Free users get { locked: true }, not an error. */
router.get(
  "/insights",
  asyncHandler(async (req, res) => {
    const data = await getInsightsService(currentUserId(req), req.user!.planTier, req.headers["x-timezone"] as string | undefined);
    sendResponse({ res, message: "Insights.", data });
  }),
);

/** XP, level and consistency over 12 months (Pro). */
router.get(
  "/levels",
  asyncHandler(async (req, res) => {
    const data = await getLevelJourneyService(currentUserId(req), req.user!.planTier, req.headers["x-timezone"] as string | undefined);
    sendResponse({ res, message: "Level journey.", data });
  }),
);

export const analyticsRoutes = router;
