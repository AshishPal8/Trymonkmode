import { z } from "zod";

export const dayParam = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD"),
});

/** Send only what changed. Values are totals for the day, not increments. */
export const updateBodyLogSchema = z
  .object({
    waterGlasses: z.number().int().min(0).max(30),
    steps: z.number().int().min(0).max(100000),
    sleepMinutes: z.number().int().min(0).max(24 * 60),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export const updateBodyGoalsSchema = z
  .object({
    waterGoalGlasses: z.number().int().min(1).max(20),
    stepsGoal: z.number().int().min(500).max(50000),
    sleepGoalMinutes: z.number().int().min(180).max(14 * 60),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, "Nothing to update");

export type UpdateBodyLogInput = z.infer<typeof updateBodyLogSchema>;
export type UpdateBodyGoalsInput = z.infer<typeof updateBodyGoalsSchema>;
