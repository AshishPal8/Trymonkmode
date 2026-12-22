import { Router } from "express";
import { z } from "zod";
import { authenticate } from "../../middlewares/auth.middleware.js";
import { authorizeRoles } from "../../middlewares/rbac.middleware.js";
import { auditAdmin } from "../../middlewares/audit.middleware.js";
import { validate } from "../../middlewares/validate.js";
import { aiLimiter, heavyLimiter } from "../../middlewares/rateLimit.middleware.js";
import { sendResponse } from "../../utils/apiResponse.js";
import { asyncHandler, currentUserId, idParam } from "../../utils/http.js";
import { aiConfigUpdateSchema, getAiConfig, updateAiConfig } from "./ai.config.js";
import { getMyAiService, setAiConsentService } from "./ai.service.js";
import { taskBreakdownService } from "./features/taskBreakdown.js";
import { planDayService } from "./features/dailyPlanner.js";
import { goalRoadmapService } from "./features/goalRoadmap.js";
import { ASK_TOPICS, askService } from "./features/ask.js";
import { createSse } from "../../utils/sse.js";
import { generateWeeklyReportService, getWeeklyReportService } from "./features/weeklyReport.js";
import { getDailyBriefingService } from "./features/dailyBriefing.js";
import { proposeMatrixService, proposeRescheduleService } from "./features/taskTools.js";
import { noteAssistService, organizeResourcesService, resourceSummaryService } from "./features/notesResources.js";
import { generateHabitCoachService, getHabitCoachService } from "./features/habitCoach.js";
import { generateJournalCompanionService, getJournalCompanionService } from "./features/journalCompanion.js";
import { generateFinanceSummaryService, getFinanceSummaryService } from "./features/financeSummary.js";
import {
  getAiStatsService,
  getAiUserDetailService,
  grantCreditsService,
  listAiUsersService,
  testAiService,
} from "./ai.admin.service.js";

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, "Use YYYY-MM").optional();
const consentSchema = z.object({ journal: z.boolean().optional(), finance: z.boolean().optional() }).strict();
const usersQuery = z.object({
  month,
  q: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(200).default(50),
});
const grantSchema = z.object({
  userId: z.number().int().positive(),
  credits: z.number().int().min(-10_000).max(10_000).refine((n) => n !== 0, "Credits can't be 0"),
  reason: z.string().trim().max(200).default(""),
});
const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM");
const breakdownSchema = z.object({
  title: z.string().trim().min(1, "Add a task title first").max(255),
  description: z.string().max(2000).optional(),
  existing: z.array(z.string().max(255)).max(30).default([]),
});
const planDaySchema = z.object({
  text: z.string().trim().min(5, "Tell the planner a bit about your day").max(20_000),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional(),
  dayStart: hhmm.default("08:00"),
  dayEnd: hhmm.default("22:00"),
});
const roadmapSchema = z.object({
  goal: z.string().trim().min(5, "Describe your goal in a few words").max(20_000),
  days: z.number().int().min(7).max(120).default(30),
  minutesPerDay: z.number().int().min(15).max(600).default(60),
  level: z.enum(["beginner", "intermediate", "advanced"]).optional(),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD").optional(),
  changes: z.string().trim().max(1000, "Keep the change under 1000 characters").optional(),
  outline: z.array(z.string().max(200)).max(12).optional(),
});
const askSchema = z
  .object({
    topic: z.enum(ASK_TOPICS),
    question: z.string().trim().min(2, "Type a question first").max(1000, "Keep your question under 1000 characters"),
    history: z
      .array(z.object({ role: z.enum(["user", "ai"]), text: z.string().max(4000) }).strict())
      .max(12)
      .default([]),
  })
  .strict();
const matrixSchema = z.object({ note: z.string().trim().max(500, "Keep the note under 500 characters").optional() }).strict().default({});
const testSchema = z.object({
  prompt: z.string().trim().min(1).max(500).default("Say hello to the Try Monk Mode admin."),
  model: z.enum(["fast", "smart"]).default("fast"),
});

const router = Router();
router.use(authenticate);

// ─── Signed-in users ─────────────────────────────────────────────────────────

router.get(
  "/me",
  asyncHandler(async (req, res) => {
    const data = await getMyAiService(currentUserId(req), req.user!.planTier);
    sendResponse({ res, message: "Your AI credits.", data });
  }),
);

router.patch(
  "/consent",
  validate({ body: consentSchema }),
  asyncHandler(async (req, res) => {
    const data = await setAiConsentService(currentUserId(req), req.body);
    sendResponse({ res, message: "AI privacy settings saved.", data });
  }),
);

// ─── AI features (cost credits) ─────────────────────────────────────────────

router.post(
  "/tasks/breakdown",
  aiLimiter,
  validate({ body: breakdownSchema }),
  asyncHandler(async (req, res) => {
    const data = await taskBreakdownService(req.user!, req.body);
    sendResponse({ res, message: "Here's a breakdown.", data });
  }),
);

router.post(
  "/plan-day",
  aiLimiter,
  validate({ body: planDaySchema }),
  asyncHandler(async (req, res) => {
    const data = await planDayService(req.user!, req.body, req.headers["x-timezone"] as string | undefined);
    sendResponse({ res, message: "Here's a plan for your day.", data });
  }),
);

/** Same as below, but streamed: `progress` events while it writes, then `done`. */
router.post(
  "/goals/roadmap/stream",
  aiLimiter,
  validate({ body: roadmapSchema }),
  asyncHandler(async (req, res) => {
    const sse = createSse(req, res);
    try {
      const data = await goalRoadmapService(req.user!, req.body, req.headers["x-timezone"] as string | undefined, {
        signal: sse.signal,
        onProgress: (p) => sse.send("progress", p),
      });
      sse.send("done", data);
      sse.end();
    } catch (err) {
      sse.fail(err);
    }
  }),
);

/** "Ask AI" boxes (habits, money, resources). Streams `text` pieces, then `done`. */
router.post(
  "/ask",
  aiLimiter,
  validate({ body: askSchema }),
  asyncHandler(async (req, res) => {
    const sse = createSse(req, res);
    try {
      const data = await askService(req.user!, req.body, {
        clientTz: req.headers["x-timezone"] as string | undefined,
        signal: sse.signal,
        onText: (piece) => sse.send("text", piece),
      });
      sse.send("done", data);
      sse.end();
    } catch (err) {
      sse.fail(err);
    }
  }),
);

router.post(
  "/goals/roadmap",
  aiLimiter,
  validate({ body: roadmapSchema }),
  asyncHandler(async (req, res) => {
    const data = await goalRoadmapService(req.user!, req.body, req.headers["x-timezone"] as string | undefined);
    sendResponse({ res, message: "Here's your roadmap.", data });
  }),
);

const tzOf = (req: { headers: Record<string, unknown> }) => req.headers["x-timezone"] as string | undefined;

/** This week's numbers + today's saved report (free). */
router.get(
  "/reports/weekly",
  heavyLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Your week.", data: await getWeeklyReportService(currentUserId(req), tzOf(req)) });
  }),
);

/** Write (or rewrite) today's AI report (costs credits). */
router.post(
  "/reports/weekly",
  aiLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Your weekly report is ready.", data: await generateWeeklyReportService(req.user!, tzOf(req)) });
  }),
);

/** Habit numbers + today's saved coaching (free). */
router.get(
  "/habits/coach",
  heavyLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Your habits.", data: await getHabitCoachService(currentUserId(req), tzOf(req)) });
  }),
);

/** Ask the habit coach (costs credits). */
router.post(
  "/habits/coach",
  aiLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Your habit coaching is ready.", data: await generateHabitCoachService(req.user!, tzOf(req)) });
  }),
);

const journalRange = z.object({ range: z.coerce.number().refine((n) => n === 7 || n === 30, "Use 7 or 30").default(7) });

/** Journal consent + numbers + today's saved insight (free). */
router.get(
  "/journal/companion",
  heavyLimiter,
  validate({ query: journalRange }),
  asyncHandler(async (req, res) => {
    const range = Number(req.query.range) as 7 | 30;
    sendResponse({ res, message: "Your journal.", data: await getJournalCompanionService(currentUserId(req), range, tzOf(req)) });
  }),
);

/** Reflect on recent entries (needs consent, costs credits). */
router.post(
  "/journal/companion",
  aiLimiter,
  validate({ body: journalRange }),
  asyncHandler(async (req, res) => {
    const data = await generateJournalCompanionService(req.user!, req.body.range as 7 | 30, tzOf(req));
    sendResponse({ res, message: "Here's your reflection.", data });
  }),
);

const financeMonth = z.object({ month });

/** Money numbers for a month + today's saved summary (free). */
router.get(
  "/finance/summary",
  heavyLimiter,
  validate({ query: financeMonth }),
  asyncHandler(async (req, res) => {
    const data = await getFinanceSummaryService(currentUserId(req), req.query.month as string | undefined, tzOf(req));
    sendResponse({ res, message: "Your month.", data });
  }),
);

/** AI money summary (needs consent, costs credits). */
router.post(
  "/finance/summary",
  aiLimiter,
  validate({ body: financeMonth }),
  asyncHandler(async (req, res) => {
    const data = await generateFinanceSummaryService(req.user!, req.body.month, tzOf(req));
    sendResponse({ res, message: "Here's your money summary.", data });
  }),
);

/** Spread overdue tasks over the next week (proposal only, costs credits). */
router.post(
  "/tasks/reschedule",
  aiLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Here's a new plan for your overdue tasks.", data: await proposeRescheduleService(req.user!, tzOf(req)) });
  }),
);

/** Suggest the Eisenhower quadrant per open task (proposal only, costs credits). */
router.post(
  "/tasks/matrix",
  aiLimiter,
  validate({ body: matrixSchema }),
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Here's how I'd sort your tasks.", data: await proposeMatrixService(req.user!, tzOf(req), req.body.note) });
  }),
);

/** Summary, key points, to-dos and tags for one note (costs credits). */
router.post(
  "/notes/:id/assist",
  aiLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Here's your note, summarised.", data: await noteAssistService(req.user!, idParam(req)) });
  }),
);

/** Study notes for a saved link; saved on the bookmark (costs credits). */
router.post(
  "/resources/:id/summary",
  aiLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Summary saved to this resource.", data: await resourceSummaryService(req.user!, idParam(req)) });
  }),
);

/** Category + tag suggestions for all resources (proposal only, costs credits). */
router.post(
  "/resources/organize",
  aiLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Here's how I'd organise them.", data: await organizeResourcesService(req.user!) });
  }),
);

/** Dashboard briefing: priorities for everyone, one saved AI tip a day for Pro. */
router.get(
  "/briefing",
  heavyLimiter,
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "Today's briefing.", data: await getDailyBriefingService(req.user!, tzOf(req)) });
  }),
);

// ─── Admins ──────────────────────────────────────────────────────────────────

const admin = Router();
admin.use(authorizeRoles("admin", "superadmin"));

admin.get(
  "/stats",
  validate({ query: z.object({ month }) }),
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "AI usage.", data: await getAiStatsService(req.query.month as string | undefined) });
  }),
);

admin.get(
  "/users",
  validate({ query: usersQuery }),
  asyncHandler(async (req, res) => {
    const q = req.query as unknown as z.infer<typeof usersQuery>;
    sendResponse({ res, message: "AI usage by user.", data: await listAiUsersService(q) });
  }),
);

admin.get(
  "/users/:id",
  asyncHandler(async (req, res) => {
    sendResponse({ res, message: "User AI usage.", data: await getAiUserDetailService(idParam(req)) });
  }),
);

admin.post(
  "/grants",
  validate({ body: grantSchema }),
  auditAdmin("ai.credits.grant"),
  asyncHandler(async (req, res) => {
    const data = await grantCreditsService(currentUserId(req), req.body);
    sendResponse({ res, message: "Credits updated.", data });
  }),
);

admin.get(
  "/config",
  asyncHandler(async (_req, res) => {
    sendResponse({ res, message: "AI settings.", data: await getAiConfig() });
  }),
);

admin.patch(
  "/config",
  validate({ body: aiConfigUpdateSchema }),
  auditAdmin("ai.config.update"),
  asyncHandler(async (req, res) => {
    const data = await updateAiConfig(req.body, currentUserId(req));
    sendResponse({ res, message: "AI settings saved.", data });
  }),
);

admin.post(
  "/test",
  aiLimiter,
  validate({ body: testSchema }),
  asyncHandler(async (req, res) => {
    const data = await testAiService(req.user!, req.body);
    sendResponse({ res, message: "AI replied.", data });
  }),
);

router.use("/admin", admin);

export const aiRoutes = router;
