import { Router, type Response } from "express";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { exportLimiter } from "../../middlewares/rateLimit.middleware.js";
import { asyncHandler, currentUserId } from "../../utils/http.js";
import { assertCanExport, exportAllService, exportCsvService } from "./export.service.js";

const router = Router();
router.use(authenticate, exportLimiter);

const stamp = () => new Date().toISOString().slice(0, 10);

function download(res: Response, filename: string, type: string, body: string) {
  res.setHeader("Content-Type", `${type}; charset=utf-8`);
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  res.setHeader("Cache-Control", "no-store");
  res.send(body);
}

/** Everything, as one JSON file. */
router.get(
  "/json",
  asyncHandler(async (req, res) => {
    assertCanExport(req.user!.planTier);
    const data = await exportAllService(currentUserId(req));
    download(res, `trymonkmode-export-${stamp()}.json`, "application/json", JSON.stringify(data, null, 2));
  }),
);

/** Spreadsheet-friendly files. */
for (const kind of ["tasks", "money", "focus"] as const) {
  router.get(
    `/${kind}.csv`,
    asyncHandler(async (req, res) => {
      assertCanExport(req.user!.planTier);
      download(res, `trymonkmode-${kind}-${stamp()}.csv`, "text/csv", await exportCsvService(currentUserId(req), kind));
    }),
  );
}

export const exportRoutes = router;
