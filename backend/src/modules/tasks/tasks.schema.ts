import { z } from "zod";

export const recurrenceSchema = z.object({
  freq: z.enum(["daily", "weekdays", "weekly", "monthly"]),
  /** weekly: which days (0 = Sunday). Defaults to the due date's weekday. */
  days: z.array(z.number().int().min(0).max(6)).min(1).max(7).optional(),
});
export type Recurrence = z.infer<typeof recurrenceSchema>;

export const createTaskSchema = z.object({
  recurrence: recurrenceSchema.nullable().optional(),
  /** Tasks that must be finished first (Pro). */
  blockedBy: z.array(z.number().int().positive()).max(5).optional(),
  goalId: z.number().int().positive().nullable().optional(),
  milestoneId: z.number().int().positive().nullable().optional(),
  title: z.string().min(1, "Task title is required").max(255),
  description: z.string().optional(),
  priority: z.enum(["P1", "P2", "P3", "P4"]).default("P2"),
  dueDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Due date must be YYYY-MM-DD"),
  dueTime: z.string().optional(),
  tags: z.array(z.string()).default([]),
  subtasks: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        completed: z.boolean().default(false),
      }),
    )
    .default([]),
  completed: z.boolean().default(false),
  quadrant: z
    .enum([
      "urgent-important",
      "notUrgent-important",
      "urgent-notImportant",
      "notUrgent-notImportant",
    ])
    .default("notUrgent-important"),
});

export const updateTaskSchema = createTaskSchema.partial();

export const taskQuerySchema = z.object({
  dueDate: z.string().optional(),
  priority: z.string().optional(),
  quadrant: z.string().optional(),
  completed: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM");
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD");

/** Many tasks at once (e.g. an approved AI plan): new ones, and times for existing ones. */
export const bulkTasksSchema = z
  .object({
    create: z
      .array(
        createTaskSchema.pick({ title: true, description: true, priority: true, quadrant: true, tags: true, subtasks: true }).extend({
          title: z.string().trim().min(1).max(255),
          description: z.string().max(2000).optional(),
          dueDate: ymd,
          dueTime: hhmm.optional(),
        }),
      )
      .max(25)
      .default([]),
    schedule: z
      .array(
        z.object({
          id: z.number().int().positive(),
          dueDate: ymd.optional(),
          dueTime: hhmm.nullable().optional(),
          priority: z.enum(["P1", "P2", "P3", "P4"]).optional(),
          quadrant: createTaskSchema.shape.quadrant.removeDefault().optional(),
        }),
      )
      .max(25)
      .default([]),
  })
  .refine((v) => v.create.length + v.schedule.length > 0, "Nothing to save.")
  .refine((v) => new Set(v.schedule.map((s) => s.id)).size === v.schedule.length, "A task is listed twice.");

export type BulkTasksInput = z.infer<typeof bulkTasksSchema>;
export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type UpdateTaskInput = z.infer<typeof updateTaskSchema>;
