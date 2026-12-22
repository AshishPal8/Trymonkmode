import { makeListStore } from "./makeListStore";

// ── Types (shapes from the API) ──────────────────────────────────────────────

export type Mood = "ecstatic" | "happy" | "neutral" | "down" | "stressed";
export interface JournalEntry {
  id: number;
  date: string;
  mood: Mood;
  rating: number;
  howWasYourDay: string;
  gratitude: string[];
  proudestAchievement: string;
  tomorrowPriority: string;
  dailyPrompt: string;
  dailyPromptAnswer: string;
  affirmation: string;
  stickers: string[];
  isLocked: boolean;
}
export interface Note {
  id: number;
  title: string;
  content: string;
  color: string;
  isPinned: boolean;
  tags: string[];
  createdAt: string;
  updatedAt: string;
}
export interface Milestone {
  id: number;
  title: string;
  dueDate: string | null;
  completed: boolean;
  orderIndex: number;
}
export interface Goal {
  id: number;
  title: string;
  description: string;
  category: string;
  status: "active" | "paused" | "done";
  deadline: string | null;
  progress: number;
  taskTotal: number;
  taskDone: number;
  milestones: Milestone[];
  createdAt: string;
}
export interface CalendarEvent {
  id: number;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  category: string;
  description: string;
}
export interface Transaction {
  id: number;
  title: string;
  amount: number;
  type: "income" | "expense";
  category: string;
  paymentMethod: string;
  date: string;
  time: string;
  createdAt: string;
}

// ── Stores ───────────────────────────────────────────────────────────────────

const MOODS: Mood[] = ["ecstatic", "happy", "neutral", "down", "stressed"];

export const useJournalStore = makeListStore<JournalEntry>({
  key: "trymonk_journal_v1",
  entity: "journal",
  path: "/journal",
  label: "journal",
  map: (j) => ({
    id: Number(j.id),
    date: j.date,
    mood: MOODS.includes(j.mood) ? j.mood : "happy",
    rating: j.rating ?? 5,
    howWasYourDay: j.howWasYourDay ?? "",
    gratitude: Array.isArray(j.gratitude) ? j.gratitude : [],
    proudestAchievement: j.proudestAchievement ?? "",
    tomorrowPriority: j.tomorrowPriority ?? "",
    dailyPrompt: j.dailyPrompt ?? "",
    dailyPromptAnswer: j.dailyPromptAnswer ?? "",
    affirmation: j.affirmation ?? "",
    stickers: Array.isArray(j.stickers) ? j.stickers : [],
    isLocked: !!j.isLocked,
  }),
});

export const useNotesStore = makeListStore<Note>({
  key: "trymonk_notes_v1",
  entity: "note",
  path: "/notes",
  label: "notes",
  map: (n) => ({
    id: Number(n.id),
    title: n.title ?? "",
    content: n.content ?? "",
    color: n.color || "#0052FF",
    isPinned: !!n.isPinned,
    tags: Array.isArray(n.tags) ? n.tags : [],
    createdAt: n.createdAt ?? new Date().toISOString(),
    updatedAt: n.updatedAt ?? n.createdAt ?? new Date().toISOString(),
  }),
});

export const useGoalsStore = makeListStore<Goal>({
  key: "trymonk_goals_v1",
  entity: "goal",
  path: "/goals",
  label: "goals",
  map: (g) => {
    const milestones: Milestone[] = (
      Array.isArray(g.milestones) ? g.milestones : []
    ).map((m: any, i: number) => ({
      id: Number(m.id ?? -(i + 1)),
      title: m.title,
      dueDate: m.dueDate ?? null,
      completed: !!m.completed,
      orderIndex: m.orderIndex ?? i,
    }));
    return {
      id: Number(g.id),
      title: g.title,
      description: g.description ?? "",
      category: g.category ?? "Learning",
      status: g.status ?? "active",
      deadline: g.deadline ?? null,
      progress:
        typeof g.progress === "number"
          ? g.progress
          : milestones.length
            ? Math.round(
                (milestones.filter((m) => m.completed).length /
                  milestones.length) *
                  100,
              )
            : 0,
      taskTotal: g.taskTotal ?? 0,
      taskDone: g.taskDone ?? 0,
      milestones,
      createdAt: g.createdAt ?? new Date().toISOString(),
    };
  },
});

export const useCalendarStore = makeListStore<CalendarEvent>({
  key: "trymonk_calendar_v1",
  entity: "event",
  path: "/calendar",
  label: "events",
  map: (e) => ({
    id: Number(e.id),
    title: e.title,
    date: e.date,
    startTime: e.startTime,
    endTime: e.endTime,
    category: e.category ?? "Deep Work",
    description: e.description ?? "",
  }),
});

export const useFinanceStore = makeListStore<Transaction>({
  key: "trymonk_finance_v1",
  entity: "transaction",
  path: "/finance",
  // All transactions, so every timeframe can be worked out on the phone (works offline).
  listUrl: "/finance?timeframe=all",
  pickList: (d) => d?.transactions ?? [],
  label: "transactions",
  map: (t) => ({
    id: Number(t.id),
    title: t.title,
    amount: Number(t.amount) || 0,
    type: t.type === "income" ? "income" : "expense",
    category: t.category ?? "General",
    paymentMethod: t.paymentMethod ?? "UPI",
    date: t.date,
    time: t.time ?? "",
    createdAt: t.createdAt ?? new Date().toISOString(),
  }),
});
