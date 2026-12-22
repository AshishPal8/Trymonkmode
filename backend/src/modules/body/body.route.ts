import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { asyncHandler, currentUserId } from "../../utils/http.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { HttpStatus } from "../../utils/httpStatus.js";
import { dayParam, updateBodyGoalsSchema, updateBodyLogSchema } from "./body.schema.js";
import { getBodyDayService, updateBodyDayService, updateBodyGoalsService } from "./body.service.js";

// Water, steps and sleep for the dashboard trackers.
//   GET   /body/2026-12-22        -> that day's numbers + goals
//   PATCH /body/2026-12-22        -> { waterGlasses?, steps?, sleepMinutes? }
//   PATCH /body/goals             -> { waterGoalGlasses?, stepsGoal?, sleepGoalMinutes? }
const router = Router();
router.use(authenticate);

router.patch(
  "/goals",
  validate({ body: updateBodyGoalsSchema }),
  asyncHandler(async (req, res) => {
    const data = await updateBodyGoalsService(currentUserId(req), req.body);
    sendResponse({ res, statusCode: HttpStatus.OK, message: "Goals saved.", data });
  }),
);

router.get(
  "/:day",
  validate({ params: dayParam }),
  asyncHandler(async (req, res) => {
    const data = await getBodyDayService(currentUserId(req), String(req.params.day));
    sendResponse({ res, statusCode: HttpStatus.OK, message: "Day loaded.", data });
  }),
);

router.patch(
  "/:day",
  validate({ params: dayParam, body: updateBodyLogSchema }),
  asyncHandler(async (req, res) => {
    const data = await updateBodyDayService(currentUserId(req), String(req.params.day), req.body);
    sendResponse({ res, statusCode: HttpStatus.OK, message: "Saved.", data });
  }),
);

export const bodyRoutes = router;
