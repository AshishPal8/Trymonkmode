import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { customAsyncStorage } from "../lib/storage";
import { api } from "../lib/api";

export interface StreakDay {
  date: string;
  dow: number;
  state: string; // "active" | "missed" | "rest" | "today" | "future" …
}
interface DashState {
  tip: string | null;
  tipLocked: boolean;
  bestTime: string | null;
  tipDate: string | null;
  weekFocusHours: number;
  streakWeek: StreakDay[];
  activeDaysThisWeek: number;
  weeklyGoalDays: number;
  weeklyBonusXp: number;
  activeToday: boolean;
  load: () => Promise<void>;
}

/** Bits of the dashboard that only the server knows (AI tip, streak week). Saved for offline. */
export const useDashboardStore = create<DashState>()(
  persist(
    (set) => ({
      tip: null,
      tipLocked: true,
      bestTime: null,
      tipDate: null,
      weekFocusHours: 0,
      streakWeek: [],
      activeDaysThisWeek: 0,
      weeklyGoalDays: 5,
      weeklyBonusXp: 100,
      activeToday: false,
      load: async () => {
        const [b, a] = await Promise.allSettled([
          api.get("/ai/briefing"),
          api.get("/analytics"),
        ]);
        if (b.status === "fulfilled") {
          const d = b.value.data?.data ?? {};
          set({
            tip: d.tip ?? null,
            tipLocked: !!d.tipLocked,
            bestTime: d.bestTime ?? null,
            tipDate: d.date ?? null,
          });
        }
        if (a.status === "fulfilled") {
          const d = a.value.data?.data ?? {};
          const s = d.streakStatus ?? {};
          set({
            weekFocusHours: d.totalFocusHours ?? 0,
            streakWeek: Array.isArray(s.week) ? s.week : [],
            activeDaysThisWeek: s.activeDaysThisWeek ?? 0,
            weeklyGoalDays: s.weeklyGoalDays ?? 5,
            weeklyBonusXp: s.weeklyBonusXp ?? 100,
            activeToday: !!s.activeToday,
          });
        }
      },
    }),
    {
      name: "trymonk_dashboard_v1",
      storage: createJSONStorage(() => customAsyncStorage),
      partialize: ({ load, ...rest }) => rest,
    },
  ),
);
