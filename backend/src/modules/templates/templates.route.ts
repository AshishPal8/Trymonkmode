import { Router } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { HttpStatus } from "../../utils/httpStatus.js";
import { asyncHandler, currentUserId, idParam } from "../../utils/http.js";
import {
  applyTemplateSchema,
  applyTemplateService,
  createTemplateService,
  deleteTemplateService,
  listTemplatesService,
  templateSchema,
  updateTemplateService,
} from "./templates.service.js";

const router = Router();
router.use(authenticate);

router.get("/", asyncHandler(async (req, res) => sendResponse({ res, message: "Templates.", data: await listTemplatesService(currentUserId(req)) })));

router.post(
  "/",
  validate({ body: templateSchema }),
  asyncHandler(async (req, res) =>
    sendResponse({ res, statusCode: HttpStatus.CREATED, message: "Template saved.", data: await createTemplateService(currentUserId(req), req.user!.planTier, req.body) }),
  ),
);

router.put(
  "/:id",
  validate({ body: templateSchema }),
  asyncHandler(async (req, res) => sendResponse({ res, message: "Template updated.", data: await updateTemplateService(currentUserId(req), idParam(req), req.body) })),
);

router.delete("/:id", asyncHandler(async (req, res) => { const data = await deleteTemplateService(currentUserId(req), idParam(req)); sendResponse({ res, message: data.message, data }); }));

router.post(
  "/:id/apply",
  validate({ body: applyTemplateSchema }),
  asyncHandler(async (req, res) => {
    const data = await applyTemplateService(currentUserId(req), req.user!.planTier, idParam(req), req.body.date, req.headers["x-timezone"] as string | undefined);
    sendResponse({ res, statusCode: HttpStatus.CREATED, message: `${data.created} tasks added.`, data });
  }),
);

export const templateRoutes = router;
