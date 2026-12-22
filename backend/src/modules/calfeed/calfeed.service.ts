// Private calendar feed (Pro): a secret .ics link the user adds to Google
// Calendar ("From URL"), Apple Calendar or Outlook. It lists their calendar
// events and tasks; calendar apps re-fetch it every few hours.

import { randomBytes } from "node:crypto";
import { and, eq, gte, lte } from "drizzle-orm";
import { db } from "../../config/db.js";
import { calendarEvents, tasks, userPlans, userSettings } from "../../db/schema.js";
import { addDays, dayInTimezone, userTimezone } from "../../utils/date.js";
import { NotFoundError, UpgradeRequiredError } from "../../utils/errors.js";
import { effectivePlanTier, isPaidTier } from "../billing/billing.plans.js";

const TOKEN_RE = /^[A-Za-z0-9_-]{32,64}$/;

export async function enableFeedService(userId: number, planTier: string) {
  if (!isPaidTier(planTier)) throw new UpgradeRequiredError("Calendar sync is part of Monk Pro.");
  const token = randomBytes(24).toString("base64url");
  await db.insert(userSettings).values({ userId, calendarFeedToken: token }).onConflictDoUpdate({ target: userSettings.userId, set: { calendarFeedToken: token } });
  return { token };
}

export async function disableFeedService(userId: number) {
  await db.update(userSettings).set({ calendarFeedToken: null }).where(eq(userSettings.userId, userId));
  return { token: null };
}

// ─── ICS ─────────────────────────────────────────────────────────────────────

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const ymd = (d: string) => d.replace(/-/g, "");
const hm = (t: string) => t.replace(":", "").padEnd(4, "0").slice(0, 4) + "00";
const stamp = () => new Date().toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
/** Lines longer than 75 octets are folded, as the spec asks. */
const fold = (line: string) => (line.length <= 74 ? line : line.match(/.{1,74}/g)!.join("\r\n "));

export async function buildFeedService(token: string): Promise<string> {
  if (!TOKEN_RE.test(token)) throw new NotFoundError("Calendar not found.");
  const [row] = await db
    .select({ userId: userSettings.userId, tz: userSettings.timezone, tier: userPlans.planTier, status: userPlans.planStatus, expires: userPlans.planExpiresAt })
    .from(userSettings)
    .leftJoin(userPlans, eq(userPlans.userId, userSettings.userId))
    .where(eq(userSettings.calendarFeedToken, token))
    .limit(1);
  // Unknown link, or Pro has ended: nothing to show.
  if (!row || !isPaidTier(effectivePlanTier(row.tier, row.status, row.expires))) throw new NotFoundError("Calendar not found.");

  const tz = userTimezone(row.tz);
  const today = dayInTimezone(new Date(), tz);
  const from = addDays(today, -30);
  const to = addDays(today, 90);
  const [events, taskRows] = await Promise.all([
    db.select().from(calendarEvents).where(and(eq(calendarEvents.userId, row.userId), gte(calendarEvents.date, from), lte(calendarEvents.date, to))).limit(1000),
    db.select().from(tasks).where(and(eq(tasks.userId, row.userId), gte(tasks.dueDate, from), lte(tasks.dueDate, to))).limit(1000),
  ]);

  const now = stamp();
  const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//TryMonkMode//Calendar//EN", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "X-WR-CALNAME:TryMonkMode", `X-WR-TIMEZONE:${tz}`, "REFRESH-INTERVAL;VALUE=DURATION:PT1H"];
  for (const e of events) {
    lines.push("BEGIN:VEVENT", `UID:event-${e.id}@trymonkmode.in`, `DTSTAMP:${now}`, `DTSTART;TZID=${tz}:${ymd(e.date)}T${hm(e.startTime)}`, `DTEND;TZID=${tz}:${ymd(e.date)}T${hm(e.endTime)}`, `SUMMARY:${esc(e.title)}`);
    if (e.description) lines.push(`DESCRIPTION:${esc(e.description.slice(0, 1000))}`);
    lines.push("END:VEVENT");
  }
  for (const t of taskRows) {
    const title = `${t.completed ? "✓ " : ""}${t.title}`;
    lines.push("BEGIN:VEVENT", `UID:task-${t.id}@trymonkmode.in`, `DTSTAMP:${now}`);
    if (t.dueTime && /^\d{2}:\d{2}$/.test(t.dueTime)) {
      lines.push(`DTSTART;TZID=${tz}:${ymd(t.dueDate)}T${hm(t.dueTime)}`, "DURATION:PT30M");
    } else {
      lines.push(`DTSTART;VALUE=DATE:${ymd(t.dueDate)}`, `DTEND;VALUE=DATE:${ymd(addDays(t.dueDate, 1))}`);
    }
    lines.push(`SUMMARY:${esc(title)}`, `DESCRIPTION:${esc(`${t.priority} task in TryMonkMode${t.description ? `\\n${t.description.slice(0, 500)}` : ""}`)}`, "TRANSP:TRANSPARENT", "END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
