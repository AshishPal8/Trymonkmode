import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { asyncHandler, currentUserId } from "../../utils/http.js";
import { searchService } from "./search.service.js";

const router = Router();
router.use(authenticate);

router.get(
  "/",
  validate({ query: z.object({ q: z.string().max(200).default("") }) }),
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Results.", data: await searchService(currentUserId(req), req.user!.planTier, String(req.query.q ?? "")) });
  }),
);

export const searchRoutes = router;
