// "Export all your data" (Pro): everything the user has made, as one JSON
// file, plus spreadsheet-friendly CSVs for tasks, money and focus.

import { asc, eq } from "drizzle-orm";
import { db } from "../../config/db.js";
import {
  achievements,
  bookmarks,
  calendarEvents,
  focusSessions,
  goalMilestones,
  goals,
  habits,
  journalEntries,
  notes,
  tasks,
  transactions,
  userAchievements,
  users,
  userSettings,
} from "../../db/schema.js";
import { UpgradeRequiredError } from "../../utils/errors.js";
import { isPaidTier } from "../billing/billing.plans.js";

// Internal bookkeeping that means nothing outside the app.
const INTERNAL = new Set(["userId", "reminderSent", "lastReminderDate", "stripeCustomerId", "stripeSubscriptionId"]);

const clean = <T extends Record<string, unknown>>(rows: T[]) =>
  rows.map((r) => Object.fromEntries(Object.entries(r).filter(([k]) => !INTERNAL.has(k))));

export function assertCanExport(planTier: string) {
  if (!isPaidTier(planTier)) throw new UpgradeRequiredError("Exporting your data is part of Monk Pro.");
}

export async function exportAllService(userId: number) {
  const [
    [profile],
    [settings],
    taskRows,
    habitRows,
    goalRows,
    milestoneRows,
    journalRows,
    noteRows,
    bookmarkRows,
    eventRows,
    moneyRows,
    focusRows,
    badgeRows,
  ] = await Promise.all([
    db
      .select({ name: users.name, email: users.email, username: users.username, title: users.title, bio: users.bio, xp: users.xp, level: users.level, joinedAt: users.createdAt })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1),
    db.select().from(userSettings).where(eq(userSettings.userId, userId)).limit(1),
    db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(asc(tasks.dueDate)),
    db.select().from(habits).where(eq(habits.userId, userId)),
    db.select().from(goals).where(eq(goals.userId, userId)),
    db.select().from(goalMilestones).where(eq(goalMilestones.userId, userId)).orderBy(asc(goalMilestones.orderIndex)),
    db.select().from(journalEntries).where(eq(journalEntries.userId, userId)).orderBy(asc(journalEntries.date)),
    db.select().from(notes).where(eq(notes.userId, userId)),
    db.select().from(bookmarks).where(eq(bookmarks.userId, userId)),
    db.select().from(calendarEvents).where(eq(calendarEvents.userId, userId)).orderBy(asc(calendarEvents.date)),
    db.select().from(transactions).where(eq(transactions.userId, userId)).orderBy(asc(transactions.date)),
    db.select().from(focusSessions).where(eq(focusSessions.userId, userId)).orderBy(asc(focusSessions.startedAt)),
    db
      .select({ badge: achievements.title, description: achievements.description, unlockedAt: userAchievements.unlockedAt })
      .from(userAchievements)
      .innerJoin(achievements, eq(achievements.id, userAchievements.achievementId))
      .where(eq(userAchievements.userId, userId)),
  ]);

  return {
    app: "Try Monk Mode",
    exportedAt: new Date().toISOString(),
    profile,
    settings: settings ? clean([settings])[0] : null,
    tasks: clean(taskRows),
    habits: clean(habitRows),
    goals: clean(goalRows).map((g) => ({ ...g, milestones: clean(milestoneRows.filter((m) => m.goalId === g.id)) })),
    journal: clean(journalRows),
    notes: clean(noteRows),
    bookmarks: clean(bookmarkRows),
    calendar: clean(eventRows),
    money: clean(moneyRows),
    focusSessions: clean(focusRows),
    badges: badgeRows,
  };
}

// ─── CSV ─────────────────────────────────────────────────────────────────────

/** One CSV cell: quoted when needed; formula-looking text is defused for Excel. */
export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = value instanceof Date ? value.toISOString() : Array.isArray(value) ? value.join(" ") : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export const toCsv = (headers: string[], rows: unknown[][]) =>
  // BOM so Excel opens ₹ and Hindi text correctly.
  "﻿" + [headers, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";

export async function exportCsvService(userId: number, kind: "tasks" | "money" | "focus") {
  if (kind === "tasks") {
    const rows = await db.select().from(tasks).where(eq(tasks.userId, userId)).orderBy(asc(tasks.dueDate));
    return toCsv(
      ["Title", "Description", "Priority", "Due date", "Due time", "Tags", "Steps done", "Done", "Completed at", "Created at"],
      rows.map((t) => {
        const steps = Array.isArray(t.subtasks) ? (t.subtasks as { completed?: boolean }[]) : [];
        return [t.title, t.description, t.priority, t.dueDate, t.dueTime, t.tags, steps.length ? `${steps.filter((s) => s.completed).length}/${steps.length}` : "", t.completed ? "yes" : "no", t.completedAt, t.createdAt];
      }),
    );
  }
  if (kind === "money") {
    const rows = await db.select().from(transactions).where(eq(transactions.userId, userId)).orderBy(asc(transactions.date));
    return toCsv(
      ["Date", "Time", "Title", "Type", "Category", "Amount (INR)", "Payment method"],
      rows.map((t) => [t.date, t.time, t.title, t.type, t.category, t.amount, t.paymentMethod]),
    );
  }
  const rows = await db.select().from(focusSessions).where(eq(focusSessions.userId, userId)).orderBy(asc(focusSessions.startedAt));
  return toCsv(
    ["Started at", "Ended at", "Minutes focused", "Minutes planned", "Mode", "Tag"],
    rows.map((f) => [f.startedAt, f.endedAt, f.durationMinutes, f.plannedMinutes, f.mode, f.tag]),
  );
}
