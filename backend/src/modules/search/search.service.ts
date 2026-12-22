// Search across the app. Free: tasks, goals, notes. Pro adds journal,
// resources, money and calendar. Simple case-insensitive matching, a few
// results per kind, newest first.

import { and, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "../../config/db.js";
import { bookmarks, calendarEvents, goals, journalEntries, notes, tasks, transactions } from "../../db/schema.js";
import { isPaidTier } from "../billing/billing.plans.js";

const PER_KIND = 6;

/** Escapes % and _ so the user's text is matched literally. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

const snippet = (text: string | null | undefined, q: string, len = 110) => {
  if (!text) return "";
  const flat = text.replace(/\s+/g, " ");
  const i = flat.toLowerCase().indexOf(q.toLowerCase());
  const start = Math.max(0, i - 30);
  return (start > 0 ? "…" : "") + flat.slice(start, start + len) + (start + len < flat.length ? "…" : "");
};

export async function searchService(userId: number, planTier: string, rawQuery: string) {
  const q = rawQuery.trim().slice(0, 80);
  const pro = isPaidTier(planTier);
  if (q.length < 2) return { query: q, results: [], proOnlyHidden: !pro };
  const p = like(q);

  const [taskRows, goalRows, noteRows, journalRows, bookmarkRows, moneyRows, eventRows] = await Promise.all([
    db
      .select({ id: tasks.id, title: tasks.title, description: tasks.description, dueDate: tasks.dueDate, completed: tasks.completed })
      .from(tasks)
      .where(and(eq(tasks.userId, userId), or(ilike(tasks.title, p), ilike(tasks.description, p))))
      .orderBy(desc(tasks.dueDate))
      .limit(PER_KIND),
    db
      .select({ id: goals.id, title: goals.title, description: goals.description, status: goals.status })
      .from(goals)
      .where(and(eq(goals.userId, userId), or(ilike(goals.title, p), ilike(goals.description, p), ilike(goals.why, p))))
      .limit(PER_KIND),
    db
      .select({ id: notes.id, title: notes.title, content: notes.content })
      .from(notes)
      .where(and(eq(notes.userId, userId), or(ilike(notes.title, p), ilike(notes.content, p))))
      .orderBy(desc(notes.updatedAt))
      .limit(PER_KIND),
    pro
      ? db
          .select({ id: journalEntries.id, date: journalEntries.date, text: journalEntries.howWasYourDay, highlights: journalEntries.highlights })
          .from(journalEntries)
          .where(and(eq(journalEntries.userId, userId), eq(journalEntries.isLocked, false), or(ilike(journalEntries.howWasYourDay, p), ilike(journalEntries.highlights, p), ilike(journalEntries.dailyPromptAnswer, p))))
          .orderBy(desc(journalEntries.date))
          .limit(PER_KIND)
      : [],
    pro
      ? db
          .select({ id: bookmarks.id, title: bookmarks.title, url: bookmarks.url, description: bookmarks.description })
          .from(bookmarks)
          .where(and(eq(bookmarks.userId, userId), or(ilike(bookmarks.title, p), ilike(bookmarks.url, p), ilike(bookmarks.description, p))))
          .limit(PER_KIND)
      : [],
    pro
      ? db
          .select({ id: transactions.id, title: transactions.title, amount: transactions.amount, type: transactions.type, date: transactions.date, category: transactions.category })
          .from(transactions)
          .where(and(eq(transactions.userId, userId), or(ilike(transactions.title, p), ilike(transactions.category, p))))
          .orderBy(desc(transactions.date))
          .limit(PER_KIND)
      : [],
    pro
      ? db
          .select({ id: calendarEvents.id, title: calendarEvents.title, date: calendarEvents.date, start: calendarEvents.startTime })
          .from(calendarEvents)
          .where(and(eq(calendarEvents.userId, userId), or(ilike(calendarEvents.title, p), ilike(calendarEvents.description, p))))
          .orderBy(desc(calendarEvents.date))
          .limit(PER_KIND)
      : [],
  ]);

  const results = [
    ...taskRows.map((t) => ({ kind: "task" as const, module: "tasks", id: t.id, title: t.title, subtitle: `${t.completed ? "Done · " : ""}due ${t.dueDate}`, snippet: snippet(t.description, q) })),
    ...goalRows.map((g) => ({ kind: "goal" as const, module: "goals", id: g.id, title: g.title, subtitle: g.status, snippet: snippet(g.description, q) })),
    ...noteRows.map((n) => ({ kind: "note" as const, module: "notes", id: n.id, title: n.title, subtitle: "Note", snippet: snippet(n.content, q) })),
    ...journalRows.map((j) => ({ kind: "journal" as const, module: "journal", id: j.id, title: `Journal · ${j.date}`, subtitle: "Journal", snippet: snippet(`${j.text} ${j.highlights ?? ""}`, q) })),
    ...bookmarkRows.map((b) => ({ kind: "resource" as const, module: "bookmarks", id: b.id, title: b.title, subtitle: b.url.replace(/^https?:\/\//, "").slice(0, 50), snippet: snippet(b.description, q) })),
    ...moneyRows.map((m) => ({ kind: "money" as const, module: "finance", id: m.id, title: m.title, subtitle: `${m.type === "income" ? "+" : "−"}₹${Number(m.amount).toLocaleString("en-IN")} · ${m.category} · ${m.date}`, snippet: "" })),
    ...eventRows.map((e) => ({ kind: "event" as const, module: "calendar", id: e.id, title: e.title, subtitle: `${e.date} ${e.start}`, snippet: "" })),
  ];
  return { query: q, results, proOnlyHidden: !pro };
}
