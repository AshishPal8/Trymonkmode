// Task templates / routines (Pro).
import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../config/db.js";
import { taskTemplates } from "../../db/schema.js";
import { addDays } from "../../utils/date.js";
import { BadRequestError, NotFoundError, UpgradeRequiredError } from "../../utils/errors.js";
import { isPaidTier } from "../billing/billing.plans.js";
import { bulkTasksService } from "../tasks/tasks.service.js";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must be HH:MM");

export const templateItemSchema = z.object({
  title: z.string().trim().min(1).max(255),
  priority: z.enum(["P1", "P2", "P3", "P4"]).default("P2"),
  /** 0 = the day the template is applied, 1 = the day after, ... */
  dayOffset: z.number().int().min(0).max(60).default(0),
  dueTime: hhmm.optional(),
  subtasks: z.array(z.string().trim().min(1).max(255)).max(20).default([]),
});

export const templateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  emoji: z.string().trim().min(1).max(16).default("📋"),
  items: z.array(templateItemSchema).min(1).max(25),
});

export const applyTemplateSchema = z.object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD") });

export type TemplateInput = z.infer<typeof templateSchema>;

const MAX_TEMPLATES = 30;

/** Ready-made routines anyone can look at (Pro to use). */
export const STARTER_TEMPLATES: TemplateInput[] = [
  {
    name: "Morning routine",
    emoji: "🌅",
    items: [
      { title: "Drink a glass of water", priority: "P3", dayOffset: 0, dueTime: "06:30", subtasks: [] },
      { title: "10 minutes of stretching", priority: "P2", dayOffset: 0, dueTime: "06:40", subtasks: [] },
      { title: "Plan the day's top 3", priority: "P1", dayOffset: 0, dueTime: "07:00", subtasks: [] },
      { title: "Deep work block", priority: "P1", dayOffset: 0, dueTime: "08:00", subtasks: [] },
    ],
  },
  {
    name: "Weekly review",
    emoji: "🗓️",
    items: [
      { title: "Clear inbox and notes", priority: "P2", dayOffset: 0, subtasks: [] },
      { title: "Review last week's wins and misses", priority: "P2", dayOffset: 0, subtasks: [] },
      { title: "Pick next week's 3 big goals", priority: "P1", dayOffset: 0, subtasks: [] },
      { title: "Block focus time in the calendar", priority: "P2", dayOffset: 0, subtasks: [] },
    ],
  },
  {
    name: "Exam day prep",
    emoji: "📚",
    items: [
      { title: "Revise formula sheet", priority: "P1", dayOffset: 0, dueTime: "09:00", subtasks: ["Make one-page summary", "Solve 5 quick problems"] },
      { title: "Full mock test", priority: "P1", dayOffset: 0, dueTime: "14:00", subtasks: [] },
      { title: "Light revision + early sleep", priority: "P2", dayOffset: 0, dueTime: "21:00", subtasks: [] },
    ],
  },
];

const assertPro = (planTier: string) => {
  if (!isPaidTier(planTier)) throw new UpgradeRequiredError("Templates and routines are part of Monk Pro.");
};

export async function listTemplatesService(userId: number) {
  const mine = await db.select().from(taskTemplates).where(eq(taskTemplates.userId, userId)).orderBy(desc(taskTemplates.timesUsed), desc(taskTemplates.createdAt));
  return { mine, starters: STARTER_TEMPLATES };
}

export async function createTemplateService(userId: number, planTier: string, input: TemplateInput) {
  assertPro(planTier);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(taskTemplates).where(eq(taskTemplates.userId, userId));
  if (n >= MAX_TEMPLATES) throw new BadRequestError(`You can keep up to ${MAX_TEMPLATES} templates.`);
  const [row] = await db.insert(taskTemplates).values({ userId, ...input }).returning();
  return row;
}

export async function updateTemplateService(userId: number, id: number, input: TemplateInput) {
  const [row] = await db.update(taskTemplates).set(input).where(and(eq(taskTemplates.id, id), eq(taskTemplates.userId, userId))).returning();
  if (!row) throw new NotFoundError("Template not found.");
  return row;
}

export async function deleteTemplateService(userId: number, id: number) {
  const gone = await db.delete(taskTemplates).where(and(eq(taskTemplates.id, id), eq(taskTemplates.userId, userId))).returning({ id: taskTemplates.id });
  if (!gone.length) throw new NotFoundError("Template not found.");
  return { message: "Template deleted." };
}

/** Creates the template's tasks starting on `date`. */
export async function applyTemplateService(userId: number, planTier: string, id: number, date: string, clientTz?: string) {
  assertPro(planTier);
  const [tpl] = await db.select().from(taskTemplates).where(and(eq(taskTemplates.id, id), eq(taskTemplates.userId, userId))).limit(1);
  if (!tpl) throw new NotFoundError("Template not found.");
  const items = z.array(templateItemSchema).parse(tpl.items);
  const result = await bulkTasksService(
    userId,
    {
      create: items.map((it, i) => ({
        title: it.title,
        priority: it.priority,
        quadrant: it.priority === "P1" ? "urgent-important" : "notUrgent-important",
        tags: [`#${tpl.name.replace(/\s+/g, "")}`.slice(0, 30)],
        subtasks: it.subtasks.map((t, j) => ({ id: `s-${Date.now()}-${i}-${j}`, title: t, completed: false })),
        dueDate: addDays(date, it.dayOffset),
        dueTime: it.dueTime,
      })),
      schedule: [],
    },
    clientTz,
  );
  await db.update(taskTemplates).set({ timesUsed: sql`${taskTemplates.timesUsed} + 1` }).where(eq(taskTemplates.id, id));
  return { created: result.created.length };
}
