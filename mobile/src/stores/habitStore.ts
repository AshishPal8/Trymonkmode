import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { customAsyncStorage } from "../lib/storage";
import type { HabitItem } from "../lib/types";
import { apiErrorMessage, habitsApi, isUpgradeError } from "../lib/api";
import {
  isNetworkError,
  mutate,
  onCreated,
  onSynced,
  syncNow,
  tempId,
  useSyncStore,
} from "../lib/offline";
import { hapticFeedback } from "../lib/haptics";
import { useUserStore } from "./userStore";
import { toast } from "../components/ui/Toast";

export function mapHabit(h: any): HabitItem {
  return {
    id: Number(h.id),
    title: h.title,
    description: h.description || "",
    category: h.category || "Productivity",
    icon: h.icon || "Zap",
    timeFrom: h.timeFrom || "",
    timeTo: h.timeTo || "",
    reminderEnabled: !!h.reminderEnabled,
    reminderTime: h.reminderTime || undefined,
    targetDays:
      Array.isArray(h.targetDays) && h.targetDays.length
        ? h.targetDays
        : [0, 1, 2, 3, 4, 5, 6],
    completedDates: Array.isArray(h.completedDates) ? h.completedDates : [],
    streak: h.streak || 0,
  };
}

/** Days in a row up to today (or yesterday), for showing streaks offline. */
function localStreak(dates: string[]) {
  const set = new Set(dates);
  const d = new Date();
  const key = (x: Date) =>
    `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}-${String(x.getDate()).padStart(2, "0")}`;
  if (!set.has(key(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (set.has(key(d))) {
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

interface HabitState {
  habits: HabitItem[];
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  add: (input: {
    title: string;
    category: string;
    targetDays: number[];
    timeFrom?: string;
  }) => Promise<boolean>;
  update: (id: number, patch: Partial<HabitItem>) => Promise<void>;
  checkIn: (id: number, date: string) => Promise<void>;
  remove: (id: number) => Promise<void>;
}

export const useHabitStore = create<HabitState>()(
  persist(
    (set, get) => ({
      habits: [],
      loading: false,
      error: null,

      load: async () => {
        set({ loading: true, error: null });
        try {
          if (useSyncStore.getState().queue.length) await syncNow();
          if (useSyncStore.getState().queue.length) return;
          const res = await habitsApi.list();
          set({ habits: (res.data?.data ?? []).map(mapHabit) });
        } catch (err) {
          if (!isNetworkError(err))
            set({ error: apiErrorMessage(err, "Couldn't load your habits.") });
        } finally {
          set({ loading: false });
        }
      },

      add: async (input) => {
        const body = {
          title: input.title.trim(),
          category: input.category,
          targetDays: input.targetDays,
          ...(input.timeFrom ? { timeFrom: input.timeFrom } : {}),
        };
        const tmp = tempId();
        set({ habits: [...get().habits, mapHabit({ ...body, id: tmp })] });
        hapticFeedback.success();
        try {
          const r = await mutate("post", "/habits", body, {
            entity: "habit",
            tempId: tmp,
          });
          if (r.data)
            set({
              habits: get().habits.map((h) =>
                h.id === tmp ? mapHabit(r.data) : h,
              ),
            });
          return true;
        } catch (err) {
          set({ habits: get().habits.filter((h) => h.id !== tmp) });
          toast.error(
            isUpgradeError(err)
              ? "Free plan has 5 habits. Get Monk Pro on the web for unlimited."
              : apiErrorMessage(err, "Couldn't add the habit."),
          );
          return false;
        }
      },

      update: async (id, patch) => {
        const before = get().habits;
        set({
          habits: before.map((h) => (h.id === id ? { ...h, ...patch } : h)),
        });
        try {
          const r = await mutate("patch", `/habits/${id}`, {
            title: patch.title,
            category: patch.category,
            targetDays: patch.targetDays,
            timeFrom: patch.timeFrom,
          });
          if (r.data)
            set({
              habits: get().habits.map((h) =>
                h.id === id ? mapHabit(r.data) : h,
              ),
            });
        } catch (err) {
          set({ habits: before });
          toast.error(apiErrorMessage(err, "Couldn't save the habit."));
        }
      },

      checkIn: async (id, date) => {
        const before = get().habits;
        const h = before.find((x) => x.id === id);
        if (!h) return;
        const done = h.completedDates.includes(date);
        set({
          habits: before.map((x) => {
            if (x.id !== id) return x;
            const completedDates = done
              ? x.completedDates.filter((d) => d !== date)
              : [...x.completedDates, date];
            return {
              ...x,
              completedDates,
              streak: localStreak(completedDates),
            };
          }),
        });
        if (done) hapticFeedback.light();
        else hapticFeedback.success();
        try {
          const r = await mutate<{ habit: any; xpGained?: number }>(
            "post",
            `/habits/${id}/check-in`,
            { date },
          );
          if (!r.data) return;
          set({
            habits: get().habits.map((x) =>
              x.id === id ? mapHabit(r.data!.habit) : x,
            ),
          });
          if (r.data.xpGained) {
            useUserStore.getState().addXP(r.data.xpGained);
            toast.success(
              `+${r.data.xpGained} XP · ${mapHabit(r.data.habit).streak} day streak 🔥`,
            );
          }
        } catch (err) {
          set({ habits: before });
          toast.error(apiErrorMessage(err, "Couldn't save the check-in."));
        }
      },

      remove: async (id) => {
        const before = get().habits;
        set({ habits: before.filter((h) => h.id !== id) });
        try {
          await mutate("delete", `/habits/${id}`);
        } catch (err) {
          set({ habits: before });
          toast.error(apiErrorMessage(err, "Couldn't delete the habit."));
        }
      },
    }),
    {
      name: "trymonk_habits_v2",
      storage: createJSONStorage(() => customAsyncStorage),
      partialize: (s) => ({ habits: s.habits }),
    },
  ),
);

onCreated("habit", (tmp, data) => {
  useHabitStore.setState({
    habits: useHabitStore
      .getState()
      .habits.map((h) => (h.id === tmp ? mapHabit(data) : h)),
  });
});
onSynced(() => {
  useHabitStore.getState().load();
});
