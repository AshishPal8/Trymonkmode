// AI settings. Stored in the `ai_config` table so admins can change them from
// the admin portal without a deploy. Every field has a default, so an empty
// table (or a partly filled one) still works.

import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../config/db.js";
import { aiConfig } from "../../db/schema.js";

/** Every AI feature in the app. The key is what we log in `ai_usage.feature`. */
export const AI_FEATURES = {
  task_breakdown: { label: "Task breakdown", credits: 3, model: "fast" },
  daily_planner: { label: "Daily planner", credits: 5, model: "smart" },
  goal_roadmap: { label: "Goal roadmap", credits: 8, model: "smart" },
  weekly_report: { label: "Weekly report", credits: 10, model: "smart" },
  daily_briefing: { label: "Daily briefing", credits: 1, model: "fast" },
  habit_coach: { label: "Habit coach", credits: 5, model: "smart" },
  habit_chat: { label: "Ask the habit coach", credits: 2, model: "smart" },
  journal_companion: { label: "Journal companion", credits: 5, model: "smart" },
  finance_summary: { label: "Finance summary", credits: 5, model: "smart" },
  finance_chat: { label: "Ask about money", credits: 2, model: "smart" },
  task_reschedule: { label: "Smart reschedule", credits: 3, model: "smart" },
  matrix_sort: { label: "Matrix sort", credits: 3, model: "fast" },
  note_assist: { label: "Note assist", credits: 2, model: "fast" },
  resource_summary: { label: "Resource summary", credits: 3, model: "smart" },
  resources_organize: { label: "Organize resources", credits: 3, model: "fast" },
  resources_chat: { label: "Ask your resources", credits: 2, model: "fast" },
  admin_test: { label: "Admin test", credits: 0, model: "fast" },
} as const;

export type AiFeature = keyof typeof AI_FEATURES;
export const AI_FEATURE_KEYS = Object.keys(AI_FEATURES) as AiFeature[];

const featureNumbers = (pick: (f: (typeof AI_FEATURES)[AiFeature]) => number) =>
  Object.fromEntries(AI_FEATURE_KEYS.map((k) => [k, pick(AI_FEATURES[k])])) as Record<AiFeature, number>;

const modelName = z.string().trim().regex(/^[a-z0-9][a-z0-9.\-]{2,59}$/, "Invalid model name");

export const aiConfigSchema = z.object({
  /** Master switch: off = every AI feature returns "AI is off" without calling Gemini. */
  enabled: z.boolean().default(true),
  /** "fast" for small jobs, "smart" for planning and analysis. */
  models: z
    .object({
      fast: modelName.default("gemini-3.5-flash-lite"),
      smart: modelName.default("gemini-3.5-flash"),
      /** Used when the main model is overloaded. */
      fallback: modelName.default("gemini-3.5-flash-lite"),
    })
    .default({}),
  credits: z
    .object({
      /** Free users get this once (a trial), not every month. */
      freeTrial: z.number().int().min(0).max(10_000).default(20),
      /** Pro users get this every calendar month. */
      proMonthly: z.number().int().min(0).max(100_000).default(300),
    })
    .default({}),
  /** Credits each feature costs. */
  costs: z
    .record(z.enum(AI_FEATURE_KEYS as [AiFeature, ...AiFeature[]]), z.number().int().min(0).max(1000))
    .default({})
    .transform((v) => ({ ...featureNumbers((f) => f.credits), ...v })),
  /** Features switched off individually (e.g. while fixing a prompt). */
  disabledFeatures: z.array(z.enum(AI_FEATURE_KEYS as [AiFeature, ...AiFeature[]])).default([]),
  /** Longest text a user can send in one request. */
  maxInputChars: z.number().int().min(200).max(20_000).default(4000),
  /** Provider prices, used only to estimate cost in the admin portal. Check ai.google.dev/pricing. */
  pricing: z
    .object({
      usdPerMillionInput: z.number().min(0).max(100).default(0.5),
      usdPerMillionOutput: z.number().min(0).max(500).default(3),
      inrPerUsd: z.number().min(1).max(500).default(88),
    })
    .default({}),
});

export type AiConfig = z.output<typeof aiConfigSchema>;
/** What an admin sends: any subset of fields. */
export const aiConfigUpdateSchema = z.object({
  enabled: z.boolean().optional(),
  models: z.object({ fast: modelName, smart: modelName, fallback: modelName }).partial().optional(),
  credits: z
    .object({ freeTrial: z.number().int().min(0).max(10_000), proMonthly: z.number().int().min(0).max(100_000) })
    .partial()
    .optional(),
  costs: z.record(z.enum(AI_FEATURE_KEYS as [AiFeature, ...AiFeature[]]), z.number().int().min(0).max(1000)).optional(),
  disabledFeatures: z.array(z.enum(AI_FEATURE_KEYS as [AiFeature, ...AiFeature[]])).optional(),
  maxInputChars: z.number().int().min(200).max(20_000).optional(),
  pricing: z
    .object({
      usdPerMillionInput: z.number().min(0).max(100),
      usdPerMillionOutput: z.number().min(0).max(500),
      inrPerUsd: z.number().min(1).max(500),
    })
    .partial()
    .optional(),
});
export type AiConfigUpdate = z.infer<typeof aiConfigUpdateSchema>;

const CONFIG_KEY = "ai";
const CACHE_MS = 30_000;
let cached: { value: AiConfig; at: number } | null = null;

/** Current AI settings (cached 30s so feature calls don't hit the DB for it). */
export async function getAiConfig(): Promise<AiConfig> {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.value;
  const [row] = await db.select({ value: aiConfig.value }).from(aiConfig).where(eq(aiConfig.key, CONFIG_KEY)).limit(1);
  const parsed = aiConfigSchema.safeParse(row?.value ?? {});
  // A broken row should never take AI down: fall back to defaults.
  const value = parsed.success ? parsed.data : aiConfigSchema.parse({});
  cached = { value, at: Date.now() };
  return value;
}

/** Merges an admin's changes into the stored settings. */
export async function updateAiConfig(update: AiConfigUpdate, adminId: number): Promise<AiConfig> {
  const current = await getAiConfig();
  const merged = aiConfigSchema.parse({
    ...current,
    ...update,
    models: { ...current.models, ...update.models },
    credits: { ...current.credits, ...update.credits },
    costs: { ...current.costs, ...update.costs },
    pricing: { ...current.pricing, ...update.pricing },
  });
  await db
    .insert(aiConfig)
    .values({ key: CONFIG_KEY, value: merged, updatedBy: adminId })
    .onConflictDoUpdate({ target: aiConfig.key, set: { value: merged, updatedBy: adminId, updatedAt: new Date() } });
  cached = { value: merged, at: Date.now() };
  return merged;
}

/** Estimated provider cost of one call, in millionths of a dollar. */
export function estimateCostMicroUsd(config: AiConfig, inputTokens: number, outputTokens: number): number {
  const { usdPerMillionInput, usdPerMillionOutput } = config.pricing;
  return Math.round(inputTokens * usdPerMillionInput + outputTokens * usdPerMillionOutput);
}
