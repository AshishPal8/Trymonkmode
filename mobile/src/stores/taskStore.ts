import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { customAsyncStorage } from "../lib/storage";
import type {
  PriorityLevel,
  Quadrant,
  Recurrence,
  TaskItem,
} from "../lib/types";
import { apiErrorMessage, tasksApi } from "../lib/api";
import {
  isNetworkError,
  mutate,
  onCreated,
  onSynced,
  syncNow,
  tempId,
  useSyncStore,
} from "../lib/offline";
import { todayStr } from "../lib/date";
import { hapticFeedback } from "../lib/haptics";
import { useUserStore } from "./userStore";
import { toast } from "../components/ui/Toast";

/** Server task → app task. */
export function mapTask(t: any): TaskItem {
  return {
    id: Number(t.id),
    title: t.title,
    description: t.description || "",
    priority: (t.priority as PriorityLevel) || "P2",
    dueDate: t.dueDate || todayStr(),
    dueTime: t.dueTime || null,
    tags: Array.isArray(t.tags) ? t.tags : [],
    subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
    completed: !!t.completed,
    completedAt: t.completedAt ?? null,
    quadrant: (t.quadrant as Quadrant) || "notUrgent-important",
    recurrence: t.recurrence ?? null,
    blockedBy: Array.isArray(t.blockedBy) ? t.blockedBy.map(Number) : [],
    goalId: t.goalId ?? null,
    createdAt: t.createdAt,
  };
}

export interface NewTask {
  title: string;
  dueDate: string;
  dueTime?: string;
  priority?: PriorityLevel;
  quadrant?: Quadrant;
  description?: string;
  recurrence?: Recurrence | null;
  tags?: string[];
}

interface TaskState {
  tasks: TaskItem[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
  load: () => Promise<void>;
  add: (input: NewTask) => Promise<boolean>;
  toggle: (id: number) => Promise<void>;
  update: (id: number, patch: Partial<TaskItem>) => Promise<void>;
  remove: (id: number) => Promise<void>;
  toggleSubtask: (id: number, subId: string) => Promise<void>;
}

export const quadrantFor = (p: PriorityLevel): Quadrant =>
  p === "P1"
    ? "urgent-important"
    : p === "P2"
      ? "notUrgent-important"
      : p === "P3"
        ? "urgent-notImportant"
        : "notUrgent-notImportant";

export const useTaskStore = create<TaskState>()(
  persist(
    (set, get) => ({
      tasks: [],
      loading: false,
      loaded: false,
      error: null,

      load: async () => {
        set({ loading: true, error: null });
        try {
          // Send changes made offline first, so the reload includes them.
          if (useSyncStore.getState().queue.length) await syncNow();
          if (useSyncStore.getState().queue.length) return; // still offline: keep what we have
          const res = await tasksApi.list();
          set({ tasks: (res.data?.data ?? []).map(mapTask), loaded: true });
        } catch (err) {
          // Offline: keep the saved copy without an error.
          if (!isNetworkError(err))
            set({ error: apiErrorMessage(err, "Couldn't load your tasks.") });
        } finally {
          set({ loading: false });
        }
      },

      add: async (input) => {
        const priority = input.priority ?? "P2";
        const body = {
          title: input.title.trim(),
          dueDate: input.dueDate,
          ...(input.dueTime ? { dueTime: input.dueTime } : {}),
          ...(input.description ? { description: input.description } : {}),
          ...(input.recurrence ? { recurrence: input.recurrence } : {}),
          ...(input.tags?.length ? { tags: input.tags } : {}),
          priority,
          quadrant: input.quadrant ?? quadrantFor(priority),
        };
        const tmp = tempId();
        set({
          tasks: [
            mapTask({
              ...body,
              id: tmp,
              completed: false,
              createdAt: new Date().toISOString(),
            }),
            ...get().tasks,
          ],
        });
        hapticFeedback.success();
        try {
          const r = await mutate("post", "/tasks", body, {
            entity: "task",
            tempId: tmp,
          });
          if (r.data)
            set({
              tasks: get().tasks.map((t) =>
                t.id === tmp ? mapTask(r.data) : t,
              ),
            });
          return true;
        } catch (err) {
          set({ tasks: get().tasks.filter((t) => t.id !== tmp) });
          toast.error(apiErrorMessage(err, "Couldn't add the task."));
          return false;
        }
      },

      toggle: async (id) => {
        const before = get().tasks;
        const task = before.find((t) => t.id === id);
        if (!task) return;
        set({
          tasks: before.map((t) =>
            t.id === id
              ? {
                  ...t,
                  completed: !t.completed,
                  completedAt: t.completed ? null : new Date().toISOString(),
                }
              : t,
          ),
        });
        if (!task.completed) hapticFeedback.success();
        else hapticFeedback.light();
        try {
          const r = await mutate<{
            task: any;
            xpGained?: number;
            nextTask?: any;
            unblocked?: { title: string }[];
          }>("post", `/tasks/${id}/toggle`);
          if (!r.data) {
            if (!task.completed)
              toast.success("Done ✓ (will sync when online)");
            return;
          }
          const d = r.data;
          let tasks = get().tasks.map((t) =>
            t.id === id ? mapTask(d.task) : t,
          );
          if (d.nextTask && !tasks.some((t) => t.id === Number(d.nextTask.id)))
            tasks = [mapTask(d.nextTask), ...tasks];
          set({ tasks });
          if (d.xpGained) useUserStore.getState().addXP(d.xpGained);
          if (d.unblocked?.length)
            toast.success(
              `🔓 Unlocked: ${d.unblocked.map((u) => u.title).join(", ")}`,
            );
          else if (d.xpGained) toast.success(`+${d.xpGained} XP`);
        } catch (err) {
          set({ tasks: before });
          toast.error(apiErrorMessage(err, "Couldn't update the task."));
        }
      },

      update: async (id, patch) => {
        const before = get().tasks;
        set({
          tasks: before.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        });
        const body: Record<string, unknown> = { ...patch };
        if (patch.priority && !patch.quadrant)
          body.quadrant = quadrantFor(patch.priority);
        if (patch.dueTime === null) body.dueTime = "";
        delete body.id;
        try {
          const r = await mutate("patch", `/tasks/${id}`, body);
          if (r.data)
            set({
              tasks: get().tasks.map((t) =>
                t.id === id ? mapTask(r.data) : t,
              ),
            });
        } catch (err) {
          set({ tasks: before });
          toast.error(apiErrorMessage(err, "Couldn't save the task."));
        }
      },

      remove: async (id) => {
        const before = get().tasks;
        set({ tasks: before.filter((t) => t.id !== id) });
        hapticFeedback.light();
        try {
          await mutate("delete", `/tasks/${id}`);
        } catch (err) {
          set({ tasks: before });
          toast.error(apiErrorMessage(err, "Couldn't delete the task."));
        }
      },

      toggleSubtask: async (id, subId) => {
        const task = get().tasks.find((t) => t.id === id);
        if (!task) return;
        hapticFeedback.light();
        await get().update(id, {
          subtasks: task.subtasks.map((s) =>
            s.id === subId ? { ...s, completed: !s.completed } : s,
          ),
        });
      },
    }),
    {
      name: "trymonk_tasks_v2",
      storage: createJSONStorage(() => customAsyncStorage),
      partialize: (s) => ({ tasks: s.tasks }),
    },
  ),
);

// A task made offline was created on the server: swap in the real one.
onCreated("task", (tmp, data) => {
  useTaskStore.setState({
    tasks: useTaskStore
      .getState()
      .tasks.map((t) => (t.id === tmp ? mapTask(data) : t)),
  });
});
onSynced(() => {
  useTaskStore.getState().load();
});
