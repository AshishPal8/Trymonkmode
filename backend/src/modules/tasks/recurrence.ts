// Repeating tasks: when one is completed, the next one is created.
import { addDays, dayOfWeek } from "../../utils/date.js";
import type { Recurrence } from "./tasks.schema.js";

/** The first date of the rule after `from`. */
function step(rule: Recurrence, from: string, anchorDay: number): string {
  if (rule.freq === "monthly") {
    const [y, m] = from.split("-").map(Number);
    const ny = m === 12 ? y + 1 : y;
    const nm = m === 12 ? 1 : m + 1;
    const last = new Date(Date.UTC(ny, nm, 0)).getUTCDate();
    return `${ny}-${String(nm).padStart(2, "0")}-${String(Math.min(anchorDay, last)).padStart(2, "0")}`;
  }
  let d = addDays(from, 1);
  for (let i = 0; i < 8; i++, d = addDays(d, 1)) {
    const dow = dayOfWeek(d);
    if (rule.freq === "daily") return d;
    if (rule.freq === "weekdays" && dow >= 1 && dow <= 5) return d;
    if (rule.freq === "weekly" && (rule.days?.length ? rule.days : [dayOfWeek(from)]).includes(dow)) return d;
  }
  return addDays(from, 7);
}

/**
 * Next due date after completing a task due on `dueDate`. If the task was
 * late, it skips ahead so the next one isn't already overdue.
 */
export function nextOccurrence(rule: Recurrence, dueDate: string, today: string): string {
  const anchorDay = Number(dueDate.slice(8, 10));
  const weekly = rule.freq === "weekly" && !rule.days?.length ? { ...rule, days: [dayOfWeek(dueDate)] } : rule;
  let next = step(weekly, dueDate, anchorDay);
  for (let i = 0; i < 400 && next < today; i++) next = step(weekly, next, anchorDay);
  return next;
}
