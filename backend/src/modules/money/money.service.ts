// Budgets and savings goals (Pro). Spending is counted from the user's own
// transactions for the current month (India time).

import { and, eq, gte, isNull, lt, lte, or, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../../config/db.js";
import { budgets, recurringTransactions, savingsGoals, transactions } from "../../db/schema.js";
import { addDays, dayInTimezone } from "../../utils/date.js";
import { BadRequestError, NotFoundError, UpgradeRequiredError } from "../../utils/errors.js";
import { isPaidTier } from "../billing/billing.plans.js";
import { loadUserTimezone } from "../ai/stats.js";

const money = z.number().positive().max(100_000_000);
export const budgetSchema = z.object({ category: z.string().trim().min(1).max(50), monthlyLimit: money });
export const savingsCreateSchema = z.object({
  name: z.string().trim().min(1).max(80),
  emoji: z.string().trim().min(1).max(16).default("🎯"),
  target: money,
  saved: z.number().min(0).max(100_000_000).default(0),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().optional(),
});
export const savingsUpdateSchema = savingsCreateSchema.partial().extend({
  /** Add (or with a negative number, take out) money. */
  addAmount: z.number().min(-100_000_000).max(100_000_000).optional(),
});

const MAX_BUDGETS = 20;
const MAX_SAVINGS = 12;
const num = (v: string | number) => Number(v) || 0;

export const assertPro = (planTier: string) => {
  if (!isPaidTier(planTier)) throw new UpgradeRequiredError("Budgets and savings goals are part of Monk Pro.");
};

export async function getMoneyPlanService(userId: number, planTier: string, clientTz?: string) {
  if (!isPaidTier(planTier)) return { locked: true as const };
  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const monthStart = `${today.slice(0, 7)}-01`;
  const [y, m] = today.split("-").map(Number);
  const monthEnd = addDays(m === 12 ? `${y + 1}-01-01` : `${y}-${String(m + 1).padStart(2, "0")}-01`, -1);
  const daysInMonth = Number(monthEnd.slice(8, 10));
  const dayOfMonth = Number(today.slice(8, 10));

  const [budgetRows, spentRows, goalRows] = await Promise.all([
    db.select().from(budgets).where(eq(budgets.userId, userId)),
    db
      .select({ category: transactions.category, spent: sql<string>`sum(${transactions.amount})` })
      .from(transactions)
      .where(and(eq(transactions.userId, userId), eq(transactions.type, "expense"), gte(transactions.date, monthStart), lte(transactions.date, monthEnd)))
      .groupBy(transactions.category),
    db.select().from(savingsGoals).where(eq(savingsGoals.userId, userId)).orderBy(savingsGoals.createdAt),
  ]);
  const spentBy = new Map(spentRows.map((r) => [r.category, num(r.spent)]));

  return {
    locked: false as const,
    month: today.slice(0, 7),
    dayOfMonth,
    daysInMonth,
    budgets: budgetRows
      .map((b) => {
        const limit = num(b.monthlyLimit);
        const spent = Math.round(spentBy.get(b.category) ?? 0);
        // Where spending is heading if this pace continues.
        const projected = Math.round((spent / Math.max(1, dayOfMonth)) * daysInMonth);
        return { category: b.category, monthlyLimit: limit, spent, left: Math.round(limit - spent), pct: Math.round((spent / limit) * 100), projected, status: spent > limit ? "over" : projected > limit ? "at_risk" : "ok" };
      })
      .sort((a, b) => b.pct - a.pct),
    savings: goalRows.map((g) => {
      const target = num(g.target);
      const saved = num(g.saved);
      let perMonthNeeded: number | null = null;
      if (g.deadline && g.deadline > today && saved < target) {
        const months = Math.max(1, Math.ceil((Date.parse(g.deadline) - Date.parse(today)) / (30 * 86400000)));
        perMonthNeeded = Math.ceil((target - saved) / months);
      }
      return { id: g.id, name: g.name, emoji: g.emoji, target, saved, pct: Math.min(100, Math.round((saved / target) * 100)), deadline: g.deadline, perMonthNeeded };
    }),
    /** Categories the user has spent on, to pick from. */
    categories: [...new Set([...spentBy.keys(), ...budgetRows.map((b) => b.category)])],
  };
}

export async function setBudgetService(userId: number, planTier: string, input: z.infer<typeof budgetSchema>) {
  assertPro(planTier);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(budgets).where(eq(budgets.userId, userId));
  const [existing] = await db.select({ id: budgets.id }).from(budgets).where(and(eq(budgets.userId, userId), eq(budgets.category, input.category))).limit(1);
  if (!existing && n >= MAX_BUDGETS) throw new BadRequestError(`You can set up to ${MAX_BUDGETS} budgets.`);
  await db
    .insert(budgets)
    .values({ userId, category: input.category, monthlyLimit: String(input.monthlyLimit) })
    .onConflictDoUpdate({ target: [budgets.userId, budgets.category], set: { monthlyLimit: String(input.monthlyLimit) } });
  return { ok: true };
}

export async function deleteBudgetService(userId: number, category: string) {
  await db.delete(budgets).where(and(eq(budgets.userId, userId), eq(budgets.category, category)));
  return { ok: true };
}

export async function createSavingsService(userId: number, planTier: string, input: z.infer<typeof savingsCreateSchema>) {
  assertPro(planTier);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(savingsGoals).where(eq(savingsGoals.userId, userId));
  if (n >= MAX_SAVINGS) throw new BadRequestError(`You can have up to ${MAX_SAVINGS} savings goals.`);
  const [row] = await db
    .insert(savingsGoals)
    .values({ userId, name: input.name, emoji: input.emoji, target: String(input.target), saved: String(input.saved), deadline: input.deadline ?? null })
    .returning();
  return row;
}

export async function updateSavingsService(userId: number, id: number, input: z.infer<typeof savingsUpdateSchema>) {
  const [g] = await db.select().from(savingsGoals).where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId))).limit(1);
  if (!g) throw new NotFoundError("Savings goal not found.");
  const saved = input.addAmount !== undefined ? Math.max(0, num(g.saved) + input.addAmount) : input.saved;
  const [row] = await db
    .update(savingsGoals)
    .set({
      ...(input.name ? { name: input.name } : {}),
      ...(input.emoji ? { emoji: input.emoji } : {}),
      ...(input.target ? { target: String(input.target) } : {}),
      ...(saved !== undefined ? { saved: String(saved) } : {}),
      ...(input.deadline !== undefined ? { deadline: input.deadline } : {}),
    })
    .where(eq(savingsGoals.id, id))
    .returning();
  return row;
}

export async function deleteSavingsService(userId: number, id: number) {
  const gone = await db.delete(savingsGoals).where(and(eq(savingsGoals.id, id), eq(savingsGoals.userId, userId))).returning({ id: savingsGoals.id });
  if (!gone.length) throw new NotFoundError("Savings goal not found.");
  return { ok: true };
}

// ─── Recurring money (Pro) ───────────────────────────────────────────────────

export const recurringSchema = z.object({
  title: z.string().trim().min(1).max(120),
  amount: money,
  type: z.enum(["expense", "income"]).default("expense"),
  category: z.string().trim().min(1).max(50).default("Bills"),
  paymentMethod: z.string().trim().min(1).max(50).default("Auto-debit"),
  dayOfMonth: z.number().int().min(1).max(28),
});
const MAX_RECURRING = 30;

const monthOf = (day: string) => day.slice(0, 7);

/**
 * Adds this month's transaction for each repeating item that's due and not
 * posted yet. The "claim" update makes it safe if two requests run at once.
 */
export async function postDueRecurringService(userId: number, planTier: string, clientTz?: string) {
  if (!isPaidTier(planTier)) return 0;
  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const month = monthOf(today);
  const day = Number(today.slice(8, 10));
  const due = await db
    .select()
    .from(recurringTransactions)
    .where(and(eq(recurringTransactions.userId, userId), eq(recurringTransactions.active, true), lte(recurringTransactions.dayOfMonth, day)));
  let posted = 0;
  for (const r of due) {
    if (r.lastPostedMonth && r.lastPostedMonth >= month) continue;
    const [claimed] = await db
      .update(recurringTransactions)
      .set({ lastPostedMonth: month })
      .where(and(eq(recurringTransactions.id, r.id), or(isNull(recurringTransactions.lastPostedMonth), lt(recurringTransactions.lastPostedMonth, month))))
      .returning({ id: recurringTransactions.id });
    if (!claimed) continue;
    await db.insert(transactions).values({
      userId,
      title: r.title,
      amount: r.amount,
      type: r.type,
      category: r.category,
      paymentMethod: r.paymentMethod,
      date: `${month}-${String(r.dayOfMonth).padStart(2, "0")}`,
      time: "09:00 AM",
    });
    posted++;
  }
  return posted;
}

export async function listRecurringService(userId: number, planTier: string) {
  if (!isPaidTier(planTier)) return { locked: true as const };
  const rows = await db.select().from(recurringTransactions).where(eq(recurringTransactions.userId, userId)).orderBy(recurringTransactions.dayOfMonth);
  const monthlyOut = rows.filter((r) => r.active && r.type === "expense").reduce((n, r) => n + num(r.amount), 0);
  const monthlyIn = rows.filter((r) => r.active && r.type === "income").reduce((n, r) => n + num(r.amount), 0);
  return {
    locked: false as const,
    items: rows.map((r) => ({ id: r.id, title: r.title, amount: num(r.amount), type: r.type, category: r.category, dayOfMonth: r.dayOfMonth, active: r.active, lastPostedMonth: r.lastPostedMonth })),
    monthlyOut: Math.round(monthlyOut),
    monthlyIn: Math.round(monthlyIn),
  };
}

export async function createRecurringService(userId: number, planTier: string, input: z.infer<typeof recurringSchema>, clientTz?: string) {
  assertPro(planTier);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(recurringTransactions).where(eq(recurringTransactions.userId, userId));
  if (n >= MAX_RECURRING) throw new BadRequestError(`You can have up to ${MAX_RECURRING} repeating items.`);
  await db.insert(recurringTransactions).values({ userId, ...input, amount: String(input.amount) });
  // Already due this month? Add it now.
  const posted = await postDueRecurringService(userId, planTier, clientTz);
  return { posted };
}

export async function updateRecurringService(userId: number, id: number, input: Partial<z.infer<typeof recurringSchema>> & { active?: boolean }) {
  const [row] = await db
    .update(recurringTransactions)
    .set((({ amount, ...rest }) => ({ ...rest, ...(amount !== undefined ? { amount: String(amount) } : {}) }))(input))
    .where(and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, userId)))
    .returning();
  if (!row) throw new NotFoundError("Not found.");
  return row;
}

export async function deleteRecurringService(userId: number, id: number) {
  const gone = await db.delete(recurringTransactions).where(and(eq(recurringTransactions.id, id), eq(recurringTransactions.userId, userId))).returning({ id: recurringTransactions.id });
  if (!gone.length) throw new NotFoundError("Not found.");
  return { ok: true };
}

// ─── Spending report (Pro) ───────────────────────────────────────────────────

export async function spendingReportService(userId: number, planTier: string, clientTz?: string) {
  if (!isPaidTier(planTier)) return { locked: true as const };
  const tz = await loadUserTimezone(userId, clientTz);
  const today = dayInTimezone(new Date(), tz);
  const months: string[] = [];
  let [y, m] = today.slice(0, 7).split("-").map(Number);
  for (let i = 0; i < 6; i++) {
    months.unshift(`${y}-${String(m).padStart(2, "0")}`);
    m--;
    if (m === 0) { m = 12; y--; }
  }
  const rows = await db
    .select({ month: sql<string>`to_char(${transactions.date}, 'YYYY-MM')`, type: transactions.type, category: transactions.category, total: sql<string>`sum(${transactions.amount})` })
    .from(transactions)
    .where(and(eq(transactions.userId, userId), gte(transactions.date, `${months[0]}-01`)))
    .groupBy(sql`1`, transactions.type, transactions.category);

  const monthly = months.map((month) => {
    const here = rows.filter((r) => r.month === month);
    const expense = here.filter((r) => r.type === "expense").reduce((n, r) => n + num(r.total), 0);
    const income = here.filter((r) => r.type === "income").reduce((n, r) => n + num(r.total), 0);
    return {
      month,
      expense: Math.round(expense),
      income: Math.round(income),
      byCategory: here
        .filter((r) => r.type === "expense")
        .map((r) => ({ category: r.category, amount: Math.round(num(r.total)) }))
        .sort((a, b) => b.amount - a.amount),
    };
  });
  const past = monthly.slice(0, 5).filter((x) => x.expense > 0);
  return {
    locked: false as const,
    months: monthly,
    avgMonthlySpend: past.length ? Math.round(past.reduce((n, x) => n + x.expense, 0) / past.length) : null,
  };
}
