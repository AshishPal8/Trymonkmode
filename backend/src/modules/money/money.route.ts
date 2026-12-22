import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { HttpStatus } from "../../utils/httpStatus.js";
import { asyncHandler, currentUserId, idParam } from "../../utils/http.js";
import {
  budgetSchema,
  createSavingsService,
  deleteBudgetService,
  deleteSavingsService,
  getMoneyPlanService,
  savingsCreateSchema,
  savingsUpdateSchema,
  setBudgetService,
  updateSavingsService,
  createRecurringService,
  deleteRecurringService,
  listRecurringService,
  recurringSchema,
  spendingReportService,
  updateRecurringService,
} from "./money.service.js";

const router = Router();
router.use(authenticate);
const tz = (h: Record<string, unknown>) => h["x-timezone"] as string | undefined;

router.get("/plan", asyncHandler(async (req, res) => sendResponse({ res, message: "Budgets and savings.", data: await getMoneyPlanService(currentUserId(req), req.user!.planTier, tz(req.headers)) })));
router.put("/budgets", validate({ body: budgetSchema }), asyncHandler(async (req, res) => sendResponse({ res, message: "Budget saved.", data: await setBudgetService(currentUserId(req), req.user!.planTier, req.body) })));
router.delete(
  "/budgets",
  validate({ body: z.object({ category: z.string().trim().min(1).max(50) }) }),
  asyncHandler(async (req, res) => sendResponse({ res, message: "Budget removed.", data: await deleteBudgetService(currentUserId(req), req.body.category) })),
);
router.post("/savings", validate({ body: savingsCreateSchema }), asyncHandler(async (req, res) => sendResponse({ res, statusCode: HttpStatus.CREATED, message: "Savings goal added.", data: await createSavingsService(currentUserId(req), req.user!.planTier, req.body) })));
router.patch("/savings/:id", validate({ body: savingsUpdateSchema }), asyncHandler(async (req, res) => sendResponse({ res, message: "Savings goal updated.", data: await updateSavingsService(currentUserId(req), idParam(req), req.body) })));
router.delete("/savings/:id", asyncHandler(async (req, res) => sendResponse({ res, message: "Savings goal deleted.", data: await deleteSavingsService(currentUserId(req), idParam(req)) })));

router.get("/recurring", asyncHandler(async (req, res) => sendResponse({ res, message: "Repeating money.", data: await listRecurringService(currentUserId(req), req.user!.planTier) })));
router.post(
  "/recurring",
  validate({ body: recurringSchema }),
  asyncHandler(async (req, res) => sendResponse({ res, statusCode: HttpStatus.CREATED, message: "Repeating item added.", data: await createRecurringService(currentUserId(req), req.user!.planTier, req.body, tz(req.headers)) })),
);
router.patch(
  "/recurring/:id",
  validate({ body: recurringSchema.partial().extend({ active: z.boolean().optional() }) }),
  asyncHandler(async (req, res) => sendResponse({ res, message: "Updated.", data: await updateRecurringService(currentUserId(req), idParam(req), req.body) })),
);
router.delete("/recurring/:id", asyncHandler(async (req, res) => sendResponse({ res, message: "Deleted.", data: await deleteRecurringService(currentUserId(req), idParam(req)) })));
router.get("/report", asyncHandler(async (req, res) => sendResponse({ res, message: "Spending report.", data: await spendingReportService(currentUserId(req), req.user!.planTier, tz(req.headers)) })));

export const moneyRoutes = router;
