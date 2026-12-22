export type ThemeMode = "dark" | "light";
export type PlanTier = "free" | "pro" | "pro_yearly" | "ai_ultra" | "lifetime";

export interface UserProfile {
  id?: number;
  email?: string;
  name: string;
  username?: string | null;
  avatar?: string | null;
  title?: string | null;
  bio?: string | null;
  theme?: ThemeMode;
  timezone?: string;
  role?: "superadmin" | "admin" | "user";
  planTier?: PlanTier | string;
  accent?: string | null;
  level: number;
  xp: number;
  levelStartXp?: number;
  nextLevelXp?: number;
  streak: number;
  weeklyFocusGoalMinutes?: number | null;
  pomodoro?: {
    focus: number;
    shortBreak: number;
    longBreak: number;
    longBreakEvery: number;
  };
  createdAt?: string;
}

export type PriorityLevel = "P1" | "P2" | "P3" | "P4";
export type Quadrant =
  | "urgent-important"
  | "notUrgent-important"
  | "urgent-notImportant"
  | "notUrgent-notImportant";

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export interface Recurrence {
  freq: "daily" | "weekdays" | "weekly" | "monthly";
  days?: number[];
}

export interface TaskItem {
  id: number;
  title: string;
  description?: string;
  priority: PriorityLevel;
  dueDate: string; // YYYY-MM-DD
  dueTime?: string | null;
  tags: string[];
  subtasks: Subtask[];
  completed: boolean;
  completedAt?: string | null;
  quadrant: Quadrant;
  recurrence?: Recurrence | null;
  blockedBy: number[];
  goalId?: number | null;
  createdAt?: string;
}

export interface HabitItem {
  id: number;
  title: string;
  description?: string;
  category: string;
  icon: string;
  timeFrom?: string;
  timeTo?: string;
  reminderEnabled?: boolean;
  reminderTime?: string;
  targetDays: number[];
  completedDates: string[];
  streak: number;
}

export interface FocusSession {
  id: number;
  durationMinutes: number;
  plannedMinutes: number;
  completed: boolean;
  mode: "pomodoro" | "stopwatch";
  tag: string;
  startedAt: string;
  endedAt: string;
}

/** One task inside a template. dayOffset 1 = the day after the chosen date. */
export interface TemplateItem {
  title: string;
  priority: PriorityLevel;
  dayOffset: number;
  dueTime?: string;
  subtasks: string[];
}

/** Saved routine (Monk Pro) that adds several tasks to a day at once. */
export interface TaskTemplate {
  id: number;
  name: string;
  emoji: string;
  items: TemplateItem[];
  timesUsed: number;
}
