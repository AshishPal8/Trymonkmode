import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { customAsyncStorage } from "../lib/storage";
import type { FocusSession } from "../lib/types";
import { apiErrorMessage, focusApi } from "../lib/api";
import { isNetworkError, mutate, onSynced, useSyncStore } from "../lib/offline";
import { cancelNotification, notifyAt } from "../lib/notifications";
import { hapticFeedback } from "../lib/haptics";
import { ymd } from "../lib/date";
import { useUserStore } from "./userStore";
import { toast } from "../components/ui/Toast";

export type FocusMode = "focus" | "short" | "long";
export type TimerStatus = "idle" | "running" | "paused";

interface FocusState {
  mode: FocusMode;
  status: TimerStatus;
  /** When the running timer hits zero (ms since epoch). */
  endsAt: number | null;
  /** Time left while paused or idle (ms). */
  remainingMs: number;
  /** When this focus block first started (for the saved session). */
  startedAt: string | null;
  focusMinutes: number;
  shortBreak: number;
  longBreak: number;
  longBreakEvery: number;
  /** Focus blocks finished since the last long break. */
  sinceLongBreak: number;
  tag: string;
  taskId: number | null;
  notificationId: string | null;
  sessions: FocusSession[];

  applySettings: (s: {
    focus?: number;
    shortBreak?: number;
    longBreak?: number;
    longBreakEvery?: number;
  }) => void;
  setFocusMinutes: (m: number) => void;
  setMode: (m: FocusMode) => void;
  setTag: (tag: string) => void;
  setTask: (id: number | null) => void;
  start: () => Promise<void>;
  pause: () => Promise<void>;
  /** Stops the block; saves the minutes done if it was focus time. */
  stop: () => Promise<void>;
  skip: () => Promise<void>;
  /** Called by the screen tick, and when the app comes back to the front. */
  check: () => Promise<void>;
  loadSessions: () => Promise<void>;
}

const minutesFor = (
  s: Pick<FocusState, "focusMinutes" | "shortBreak" | "longBreak">,
  mode: FocusMode,
) =>
  mode === "focus"
    ? s.focusMinutes
    : mode === "short"
      ? s.shortBreak
      : s.longBreak;

let finishing = false;

export const useFocusStore = create<FocusState>()(
  persist(
    (set, get) => {
      const save = async (minutes: number, completed: boolean) => {
        const { startedAt, tag, taskId, focusMinutes } = get();
        if (minutes < 1 || !startedAt) return;
        try {
          const endedAt = new Date().toISOString();
          const body = {
            durationMinutes: Math.round(minutes),
            plannedMinutes: focusMinutes,
            completed,
            mode: "pomodoro" as const,
            tag,
            ...(taskId ? { taskId } : {}),
            startedAt,
            endedAt,
          };
          // Show it in today's total right away, online or not.
          const local = { id: -Date.now(), ...body } as FocusSession;
          set({ sessions: [local, ...get().sessions] });
          const r = await mutate<{ session: FocusSession; xpGained?: number }>(
            "post",
            "/focus/sessions",
            body,
          );
          if (!r.data) return 0;
          set({
            sessions: get().sessions.map((x) =>
              x.id === local.id ? r.data!.session : x,
            ),
          });
          if (r.data.xpGained) useUserStore.getState().addXP(r.data.xpGained);
          return r.data.xpGained ?? 0;
        } catch (err) {
          toast.error(apiErrorMessage(err, "Couldn't save the focus session."));
        }
      };

      const toMode = (mode: FocusMode) =>
        set({
          mode,
          status: "idle",
          endsAt: null,
          startedAt: null,
          remainingMs: minutesFor(get(), mode) * 60_000,
          notificationId: null,
        });

      return {
        mode: "focus",
        status: "idle",
        endsAt: null,
        remainingMs: 25 * 60_000,
        startedAt: null,
        focusMinutes: 25,
        shortBreak: 5,
        longBreak: 15,
        longBreakEvery: 4,
        sinceLongBreak: 0,
        tag: "Deep Work",
        taskId: null,
        notificationId: null,
        sessions: [],

        applySettings: (s) => {
          const next = {
            focusMinutes: s.focus ?? get().focusMinutes,
            shortBreak: s.shortBreak ?? get().shortBreak,
            longBreak: s.longBreak ?? get().longBreak,
            longBreakEvery: s.longBreakEvery ?? get().longBreakEvery,
          };
          set(next);
          if (get().status === "idle")
            set({ remainingMs: minutesFor(next, get().mode) * 60_000 });
        },

        setFocusMinutes: (m) => {
          set({ focusMinutes: m });
          if (get().status === "idle" && get().mode === "focus")
            set({ remainingMs: m * 60_000 });
          useUserStore
            .getState()
            .updateProfile({ focusDuration: m })
            .catch(() => {});
        },

        setMode: (m) => {
          if (get().status !== "idle") return;
          toMode(m);
        },

        setTag: (tag) => set({ tag }),
        setTask: (taskId) => set({ taskId }),

        start: async () => {
          const s = get();
          if (s.status === "running") return;
          const left =
            s.status === "paused"
              ? s.remainingMs
              : minutesFor(s, s.mode) * 60_000;
          const endsAt = Date.now() + left;
          set({
            status: "running",
            endsAt,
            startedAt: s.startedAt ?? new Date().toISOString(),
          });
          hapticFeedback.medium();
          const id = await notifyAt(
            endsAt,
            s.mode === "focus" ? "Focus block done 🧘" : "Break over",
            s.mode === "focus"
              ? "Nice work. Time for a break."
              : "Ready for the next focus block?",
          );
          // The user may have paused while we were asking for permission.
          if (get().status === "running" && get().endsAt === endsAt)
            set({ notificationId: id });
          else cancelNotification(id);
          if (s.mode === "focus")
            focusApi
              .setPresence(new Date(endsAt).toISOString())
              .catch(() => {});
        },

        pause: async () => {
          const s = get();
          if (s.status !== "running" || !s.endsAt) return;
          await cancelNotification(s.notificationId);
          set({
            status: "paused",
            remainingMs: Math.max(0, s.endsAt - Date.now()),
            endsAt: null,
            notificationId: null,
          });
          hapticFeedback.light();
          focusApi.clearPresence().catch(() => {});
        },

        stop: async () => {
          const s = get();
          await cancelNotification(s.notificationId);
          if (s.mode === "focus" && s.status !== "idle") {
            const left =
              s.status === "running" && s.endsAt
                ? s.endsAt - Date.now()
                : s.remainingMs;
            const doneMin = (s.focusMinutes * 60_000 - left) / 60_000;
            const xp = await save(doneMin, false);
            if (xp)
              toast.success(`Saved ${Math.round(doneMin)} min · +${xp} XP`);
            focusApi.clearPresence().catch(() => {});
          }
          toMode(s.mode);
        },

        skip: async () => {
          const s = get();
          await cancelNotification(s.notificationId);
          if (s.mode === "focus") {
            if (s.status !== "idle") await get().stop();
            const since = s.sinceLongBreak + 1;
            set({ sinceLongBreak: since >= s.longBreakEvery ? 0 : since });
            toMode(since >= s.longBreakEvery ? "long" : "short");
          } else toMode("focus");
        },

        check: async () => {
          const s = get();
          if (
            s.status !== "running" ||
            !s.endsAt ||
            Date.now() < s.endsAt ||
            finishing
          )
            return;
          finishing = true;
          try {
            hapticFeedback.success();
            if (s.mode === "focus") {
              const xp = await save(s.focusMinutes, true);
              focusApi.clearPresence().catch(() => {});
              const since = s.sinceLongBreak + 1;
              const long = since >= s.longBreakEvery;
              set({ sinceLongBreak: long ? 0 : since });
              toMode(long ? "long" : "short");
              toast.success(
                `${s.focusMinutes} min focused${xp ? ` · +${xp} XP` : ""}. ${long ? "Long break!" : "Short break."}`,
              );
            } else {
              toMode("focus");
              toast.success("Break over. Ready when you are.");
            }
          } finally {
            finishing = false;
          }
        },

        loadSessions: async () => {
          try {
            const res = await focusApi.sessions(30);
            // Keep sessions saved offline that the server hasn't got yet.
            const waiting = useSyncStore
              .getState()
              .queue.some((q) => q.url === "/focus/sessions");
            const pending = waiting
              ? get().sessions.filter((x) => x.id < 0)
              : [];
            set({ sessions: [...pending, ...(res.data?.data ?? [])] });
          } catch (err) {
            if (!isNetworkError(err)) console.warn("focus sessions", err);
          }
        },
      };
    },
    {
      name: "trymonk_focus_v2",
      storage: createJSONStorage(() => customAsyncStorage),
      // Keep the running timer so it survives the app being closed.
      partialize: (s) => ({
        sessions: s.sessions.slice(0, 200),
        mode: s.mode,
        status: s.status,
        endsAt: s.endsAt,
        remainingMs: s.remainingMs,
        startedAt: s.startedAt,
        focusMinutes: s.focusMinutes,
        shortBreak: s.shortBreak,
        longBreak: s.longBreak,
        longBreakEvery: s.longBreakEvery,
        sinceLongBreak: s.sinceLongBreak,
        tag: s.tag,
        taskId: s.taskId,
        notificationId: s.notificationId,
      }),
    },
  ),
);

/** Focus minutes finished today (local day). */
export function todayFocusMinutes(sessions: FocusSession[]) {
  const today = ymd();
  return sessions
    .filter((s) => ymd(new Date(s.endedAt)) === today)
    .reduce((n, s) => n + (s.durationMinutes || 0), 0);
}

onSynced(() => {
  useFocusStore.getState().loadSessions();
});
