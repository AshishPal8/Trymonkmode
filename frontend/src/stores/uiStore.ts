import { create } from "zustand";
import { ActiveModuleId, CategoryHub, AppPageItem } from "@/lib/types";
import {
  tasksApi,
  habitsApi,
  calendarApi,
  journalApi,
  notesApi,
  goalsApi,
  bookmarksApi,
  financeApi,
  focusApi,
} from "@/lib/api";
import { useFocusStore } from "./focusStore";
import { toLocalIsoString } from "@/lib/utils";
import { getTodayDateString } from "@/lib/utils";
import { useTaskStore } from "./taskStore";
import { useHabitStore } from "./habitStore";
import { useCalendarStore } from "./calendarStore";
import { useJournalStore } from "./journalStore";
import { useNotesStore } from "./notesStore";
import { useGoalsStore } from "./goalsStore";
import { useBookmarksStore } from "./bookmarksStore";
import { useFinanceStore } from "./financeStore";
import { useAnalyticsStore } from "./analyticsStore";
import { useUserStore } from "./userStore";

export const DEFAULT_PAGES: AppPageItem[] = [
  {
    id: 1,
    key: "dashboard",
    name: "Dashboard",
    path: "/dashboard",
    hub: "Productivity",
    icon: "LayoutDashboard",
    orderIndex: 1,
  },
  {
    id: 2,
    key: "tasks",
    name: "Tasks",
    path: "/tasks",
    hub: "Productivity",
    icon: "CheckSquare",
    orderIndex: 2,
  },
  {
    id: 3,
    key: "calendar",
    name: "Calendar",
    path: "/calendar",
    hub: "Productivity",
    icon: "Calendar",
    orderIndex: 3,
  },
  {
    id: 4,
    key: "matrix",
    name: "Matrix",
    path: "/matrix",
    hub: "Productivity",
    icon: "Grid",
    orderIndex: 4,
  },
  {
    id: 5,
    key: "goals",
    name: "Goals & OKRs",
    path: "/goals",
    hub: "Productivity",
    icon: "Target",
    orderIndex: 5,
  },
  {
    id: 6,
    key: "pomodoro",
    name: "Focus Timer",
    path: "/pomodoro",
    hub: "Focus",
    icon: "Clock",
    orderIndex: 6,
  },
  {
    id: 7,
    key: "habits",
    name: "Habits",
    path: "/habits",
    hub: "Mind & Wellness",
    icon: "Zap",
    orderIndex: 7,
  },
  {
    id: 8,
    key: "journal",
    name: "Journal",
    path: "/journal",
    hub: "Mind & Wellness",
    icon: "BookOpen",
    orderIndex: 8,
  },
  {
    id: 9,
    key: "notes",
    name: "Notes & Ideas",
    path: "/notes",
    hub: "Mind & Wellness",
    icon: "FileText",
    orderIndex: 9,
  },
  {
    id: 10,
    key: "bookmarks",
    name: "Resources",
    path: "/bookmarks",
    hub: "Growth & Finance",
    icon: "Bookmark",
    orderIndex: 10,
  },
  {
    id: 11,
    key: "finance",
    name: "Finance",
    path: "/finance",
    hub: "Growth & Finance",
    icon: "DollarSign",
    orderIndex: 11,
  },
  {
    id: 12,
    key: "leaderboard",
    name: "Leaderboard",
    path: "/leaderboard",
    hub: "Community",
    icon: "Trophy",
    orderIndex: 12,
  },
  {
    id: 13,
    key: "challenges",
    name: "Challenges",
    path: "/challenges",
    hub: "Community",
    icon: "Swords",
    orderIndex: 13,
  },
  {
    id: 14,
    key: "groups",
    name: "Groups",
    path: "/groups",
    hub: "Community",
    icon: "UsersRound",
    orderIndex: 14,
  },
];

export interface UIStoreState {
  activeModule: ActiveModuleId;
  setActiveModule: (id: ActiveModuleId) => void;
  activeCategory: CategoryHub;
  setActiveCategory: (cat: CategoryHub) => void;

  pages: AppPageItem[];
  setPages: (pages: AppPageItem[]) => void;

  loadedModules: Record<string, boolean>;
  loadModuleData: (moduleId: ActiveModuleId, force?: boolean) => Promise<void>;

  isQuickAddOpen: boolean;
  openQuickAdd: () => void;
  closeQuickAdd: () => void;

  isProfileModalOpen: boolean;
  openProfileModal: () => void;
  closeProfileModal: () => void;
}

export const useUIStore = create<UIStoreState>((set, get) => ({
  activeModule: "dashboard",
  setActiveModule: (id: ActiveModuleId) => {
    set({ activeModule: id });
    get().loadModuleData(id);
  },

  activeCategory: "productivity",
  setActiveCategory: (cat: CategoryHub) => set({ activeCategory: cat }),

  pages: DEFAULT_PAGES,
  setPages: (pages: AppPageItem[]) => set({ pages }),

  loadedModules: {},

  loadModuleData: async (moduleId: ActiveModuleId, force = false) => {
    const { loadedModules } = get();
    const isAuthenticated = useUserStore.getState().isAuthenticated;
    if (!isAuthenticated) return;
    if (loadedModules[moduleId] && !force) return;

    set((state) => ({
      loadedModules: { ...state.loadedModules, [moduleId]: true },
    }));

    try {
      switch (moduleId) {
        case "pomodoro":
        case "stopwatch": {
          // Whole history; the server trims it to 30 days on the Free plan.
          const focusRes = await focusApi.getSessions(3650).catch(() => null);
          if (Array.isArray(focusRes?.data?.data)) {
            useFocusStore.getState().setFocusSessions(
              focusRes.data.data.map((f: any) => ({
                id: String(f.id),
                durationMinutes: f.durationMinutes,
                mode: f.mode,
                tag: f.tag,
                taskTitle: f.taskTitle || undefined,
                notes: f.notes || undefined,
                completed: !!f.completed,
                timestamp: toLocalIsoString(new Date(f.endedAt)),
              })),
            );
          }
          break;
        }

        case "analytics": {
          await useAnalyticsStore.getState().ensureAnalytics();
          break;
        }

        // One task list serves Tasks, Matrix, Dashboard and Goals: always
        // load it under the "tasks" key so it's fetched once.
        case "matrix": {
          await get().loadModuleData("tasks");
          break;
        }

        case "dashboard": {
          // The dashboard shows tasks, habits, events, today's focus and goals.
          await Promise.all([
            get().loadModuleData("tasks"),
            useAnalyticsStore.getState().ensureAnalytics(),
            get().loadModuleData("habits"),
            get().loadModuleData("calendar"),
            get().loadModuleData("pomodoro"),
            get().loadModuleData("goals"),
          ]);
          break;
        }

        case "tasks": {
          const tasksRes = await tasksApi.getTasks().catch(() => null);
          if (tasksRes?.data?.data) {
            useTaskStore.getState().setTasks(
              tasksRes.data.data.map((t: any) => ({
                id: String(t.id),
                title: t.title,
                description: t.description || "",
                priority: t.priority || "P2",
                dueDate: t.dueDate || getTodayDateString(),
                dueTime: t.dueTime || undefined, // no time = no reminder (it used to default to 09:00)
                category: "General",
                tags: t.tags || [],
                subtasks: t.subtasks || [],
                completed: !!t.completed,
                completedAt: t.completedAt || undefined,
                quadrant: t.quadrant || "notUrgent-important",
                createdAt: t.createdAt
                  ? String(t.createdAt).slice(0, 10)
                  : getTodayDateString(),
                goalId: t.goalId ? String(t.goalId) : null,
                milestoneId: t.milestoneId ? String(t.milestoneId) : null,
                recurrence: t.recurrence ?? null,
                blockedBy: Array.isArray(t.blockedBy) ? t.blockedBy.map(String) : [],
              })),
            );
          }
          break;
        }

        case "habits": {
          const habitsRes = await habitsApi.getHabits().catch(() => null);
          if (habitsRes?.data?.data) {
            useHabitStore.getState().setHabits(
              habitsRes.data.data.map((h: any) => ({
                id: String(h.id),
                title: h.title,
                description: h.description || "",
                // Keep the habit's real time and reminder: edits send these back.
                timeFrom: h.timeFrom || "",
                timeTo: h.timeTo || "",
                reminderEnabled: !!h.reminderEnabled,
                reminderTime: h.reminderTime || undefined,
                priority: "high",
                category: (h.category as any) || "Work",
                icon: h.icon || "Zap",
                targetDays: h.targetDays || [0, 1, 2, 3, 4, 5, 6],
                completedDates: h.completedDates || [],
                streak: h.streak || 0,
                color: h.color || "#3B82F6",
                createdAt: h.createdAt
                  ? String(h.createdAt).slice(0, 10)
                  : getTodayDateString(),
              })),
            );
          }
          break;
        }

        case "calendar": {
          const calRes = await calendarApi.getEvents().catch(() => null);
          if (calRes?.data?.data) {
            useCalendarStore.getState().setCalendarEvents(
              calRes.data.data.map((e: any) => ({
                id: String(e.id),
                title: e.title,
                description: e.description || "",
                date: e.date,
                startTime: e.startTime,
                endTime: e.endTime,
                category: (e.category?.toLowerCase() as any) || "deep-work",
                color: "#6366F1",
              })),
            );
          }
          break;
        }

        case "journal": {
          const jRes = await journalApi.getEntries().catch(() => null);
          if (jRes?.data?.data) {
            useJournalStore.getState().setJournalEntries(
              jRes.data.data.map((j: any) => ({
                id: String(j.id),
                date: j.date || getTodayDateString(),
                mood: (j.mood as any) || "neutral",
                rating: j.energyLevel ? Math.round(j.energyLevel / 2) : 4,
                howWasYourDay: j.content || "",
                highlights: "",
                gratitude: Array.isArray(j.gratitudeItems)
                  ? j.gratitudeItems
                  : [],
                proudestAchievement: "",
                tomorrowPriority: "",
                stickers: Array.isArray(j.tags) ? j.tags : [],
                affirmation: "",
                dailyPrompt: j.promptQuestion || "",
                dailyPromptAnswer: j.promptAnswer || "",
                createdAt: j.createdAt
                  ? String(j.createdAt).slice(0, 10)
                  : getTodayDateString(),
              })),
            );
          }
          break;
        }

        case "notes": {
          const nRes = await notesApi.getNotes().catch(() => null);
          if (nRes?.data?.data) {
            useNotesStore.getState().setNotes(
              nRes.data.data.map((n: any) => ({
                id: String(n.id),
                title: n.title,
                content: n.content || "",
                tags: Array.isArray(n.tags) ? n.tags : [],
                isPinned: !!n.isPinned,
                color: n.color || "#3B82F6",
                createdAt: n.createdAt
                  ? String(n.createdAt).slice(0, 10)
                  : getTodayDateString(),
              })),
            );
          }
          break;
        }

        case "goals": {
          // Goals show their linked tasks, so make sure tasks are loaded too.
          await Promise.all([
            useGoalsStore.getState().fetchGoals(),
            get().loadModuleData("tasks"),
          ]);
          break;
        }

        case "bookmarks": {
          const bRes = await bookmarksApi.getBookmarks().catch(() => null);
          if (bRes?.data?.data) {
            useBookmarksStore.getState().setBookmarks(
              bRes.data.data.map((b: any) => ({
                id: String(b.id),
                title: b.title,
                url: b.url,
                category: (b.category as any) || "Articles",
                type: "article",
                notes: b.description || "",
                image: b.image ?? null,
                aiNotes: b.aiNotes ?? null,
                tags: Array.isArray(b.tags) ? b.tags : [],
                isFavorite: !!b.isPinned,
                isRead: false,
                createdAt: b.createdAt
                  ? String(b.createdAt).slice(0, 10)
                  : getTodayDateString(),
              })),
            );
          }
          break;
        }

        case "finance": {
          const fRes = await financeApi.getOverview().catch(() => null);
          const rawTxs = fRes?.data?.data?.transactions || fRes?.data?.data;
          if (Array.isArray(rawTxs)) {
            useFinanceStore.getState().setTransactions(
              rawTxs.map((tx: any) => ({
                id: String(tx.id),
                title: tx.title,
                amount: Number(tx.amount) || 0,
                type: (tx.type as any) || "expense",
                category: (tx.category as any) || "General",
                paymentMethod: (tx.paymentMethod as any) || "Credit Card",
                date: tx.date || getTodayDateString(),
                time: tx.time || "12:00",
              })),
            );
          }
          break;
        }
      }
    } catch {}
  },

  isQuickAddOpen: false,
  openQuickAdd: () => set({ isQuickAddOpen: true }),
  closeQuickAdd: () => set({ isQuickAddOpen: false }),

  isProfileModalOpen: false,
  openProfileModal: () => set({ isProfileModalOpen: true }),
  closeProfileModal: () => set({ isProfileModalOpen: false }),
}));
