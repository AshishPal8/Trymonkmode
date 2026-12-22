import axios, { AxiosError, InternalAxiosRequestConfig } from "axios";
import type { AchievementInput, AiConfig, LeaderboardSort, NewChallengeInput, NewGroupInput } from "./types";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ||
  (typeof window !== "undefined" ? "/api/v1" : "http://localhost:4000/api/v1");

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  // Crucial for Web: Automatically sends and receives HTTP-Only Cookies (access_token, refresh_token)
  withCredentials: true,
});

// Request Interceptor: Attach Bearer token as fallback if present in storage (for Mobile/App environments)
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    if (typeof window !== "undefined") {
      const token =
        localStorage.getItem("trymonk_access_token") ||
        localStorage.getItem("aura_access_token");
      if (
        token &&
        token !== "undefined" &&
        config.headers &&
        !config.headers.Authorization
      ) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      try {
        const clientTz = Intl.DateTimeFormat().resolvedOptions().timeZone;
        if (clientTz && config.headers) {
          config.headers["x-timezone"] = clientTz;
        }
      } catch {}
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Response Interceptor: Silent Token Refresh on 401 via HTTP-Only Cookies (Web) or Bearer Token (App)
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (value?: unknown) => void;
  reject: (reason?: unknown) => void;
}> = [];

const processQueue = (
  error: AxiosError | null,
  token: string | null = null,
) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/** Fired when the server answers with code UPGRADE_REQUIRED (a Free limit was hit). */
export const UPGRADE_REQUIRED_EVENT = "trymonk:upgrade-required";

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const body = error.response?.data as { code?: string; message?: string } | undefined;
    if (body?.code === "UPGRADE_REQUIRED" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(UPGRADE_REQUIRED_EVENT, { detail: body.message }));
    }
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (typeof window === "undefined") {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        })
          .then((token) => {
            if (token && originalRequest.headers) {
              originalRequest.headers.Authorization = `Bearer ${token}`;
            }
            originalRequest._retry = true;
            return api(originalRequest);
          })
          .catch((err) => Promise.reject(err));
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const fallbackRefreshToken =
          localStorage.getItem("trymonk_refresh_token") ||
          localStorage.getItem("aura_refresh_token") ||
          undefined;

        const response = await axios.post(
          `${API_BASE_URL}/auth/refresh-token`,
          fallbackRefreshToken ? { refreshToken: fallbackRefreshToken } : {},
          { withCredentials: true },
        );

        const newAccessToken = response.data?.data?.accessToken;
        const newRefreshToken = response.data?.data?.refreshToken;

        if (newAccessToken) {
          localStorage.setItem("trymonk_access_token", newAccessToken);
        }
        if (newRefreshToken) {
          localStorage.setItem("trymonk_refresh_token", newRefreshToken);
        }

        processQueue(null, newAccessToken);
        // The original request still carries the expired Bearer header (the
        // request interceptor won't overwrite an existing one), so swap it in.
        if (newAccessToken && originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        }
        return api(originalRequest);
      } catch (refreshErr) {
        processQueue(refreshErr as AxiosError, null);
        localStorage.removeItem("trymonk_access_token");
        localStorage.removeItem("trymonk_refresh_token");
        localStorage.removeItem("aura_access_token");
        localStorage.removeItem("aura_refresh_token");
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

// ==========================================
// Strongly-Typed API Client Methods
// ==========================================

export const authApi = {
  sendOtp: (email: string, name?: string, type?: "login" | "signup") =>
    api.post("/auth/send-otp", { email, name, type }),
  verifyOtp: (
    email: string,
    otp: string,
    name?: string,
    type?: "login" | "signup",
  ) => api.post("/auth/verify-otp", { email, otp, name, type }),
  refreshToken: (refreshToken?: string) =>
    api.post("/auth/refresh-token", refreshToken ? { refreshToken } : {}),
  exchangeGoogleCode: (code: string) =>
    api.post("/auth/google/exchange", { code }),
  getMe: () => api.get("/auth/me"),
  logout: (refreshToken?: string) =>
    api.post("/auth/logout", refreshToken ? { refreshToken } : {}),
};

export const pagesApi = {
  getPages: () => api.get("/pages"),
  getAllPagesAdmin: () => api.get("/pages/admin/all"),
  createPage: (data: any) => api.post("/pages", data),
  updatePage: (id: number, data: any) => api.patch(`/pages/${id}`, data),
  togglePage: (id: number) => api.post(`/pages/${id}/toggle`),
};

export const journalApi = {
  getEntries: () => api.get("/journal"),
  getEntryByDate: (date: string) => api.get(`/journal/date/${date}`),
  saveEntry: (data: any) => api.post("/journal", data),
  deleteEntry: (id: number) => api.delete(`/journal/${id}`),
  getDailyPrompt: (shuffle = false) =>
    api.get(`/journal/daily-prompt${shuffle ? "?shuffle=true" : ""}`),
};

export const tasksApi = {
  getTasks: (params?: any) => api.get("/tasks", { params }),
  createTask: (data: any) => api.post("/tasks", data),
  updateTask: (id: number, data: any) => api.patch(`/tasks/${id}`, data),
  toggleTask: (id: number) => api.post(`/tasks/${id}/toggle`),
  deleteTask: (id: number) => api.delete(`/tasks/${id}`),
  /** Many at once: new tasks, and new date/time for existing ones. */
  bulk: (input: {
    create: { title: string; description?: string; priority: string; quadrant: string; dueDate: string; dueTime?: string; tags?: string[] }[];
    schedule: { id: number; dueDate?: string; dueTime?: string | null; priority?: string; quadrant?: string }[];
  }) => api.post("/tasks/bulk", input),
};

export const habitsApi = {
  getHabits: () => api.get("/habits"),
  createHabit: (data: any) => api.post("/habits", data),
  updateHabit: (id: number, data: any) => api.patch(`/habits/${id}`, data),
  toggleCheckIn: (id: number, date: string) =>
    api.post(`/habits/${id}/check-in`, { date }),
  deleteHabit: (id: number) => api.delete(`/habits/${id}`),
};

export const calendarApi = {
  getEvents: (date?: string) => api.get("/calendar", { params: { date } }),
  createEvent: (data: any) => api.post("/calendar", data),
  updateEvent: (id: number, data: any) => api.patch(`/calendar/${id}`, data),
  deleteEvent: (id: number) => api.delete(`/calendar/${id}`),
};

export const financeApi = {
  getOverview: (params?: {
    timeframe?: "daily" | "monthly" | "yearly" | "all";
    date?: string;
    month?: string;
    year?: string;
  }) => api.get("/finance", { params }),
  createTransaction: (data: any) => api.post("/finance", data),
  deleteTransaction: (id: number) => api.delete(`/finance/${id}`),
};

export const goalsApi = {
  getGoals: (timeframe?: string) =>
    api.get("/goals", { params: { timeframe } }),
  createGoal: (data: any) => api.post("/goals", data),
  /** Goal + milestones + their tasks in one go (an approved AI roadmap). */
  createWithPlan: (data: {
    goal: Record<string, unknown>;
    milestones: { title: string; dueDate?: string; tasks: { title: string; dueDate: string; priority: string; description?: string }[] }[];
  }) => api.post("/goals/with-plan", data),
  getGoal: (id: number) => api.get(`/goals/${id}`),
  updateGoal: (id: number, data: any) => api.patch(`/goals/${id}`, data),
  deleteGoal: (id: number) => api.delete(`/goals/${id}`),
  createMilestone: (
    goalId: number,
    data: { title: string; dueDate?: string | null },
  ) => api.post(`/goals/${goalId}/milestones`, data),
  updateMilestone: (
    milestoneId: number,
    data: {
      title?: string;
      dueDate?: string | null;
      completed?: boolean;
      orderIndex?: number;
    },
  ) => api.patch(`/goals/milestones/${milestoneId}`, data),
  deleteMilestone: (milestoneId: number) =>
    api.delete(`/goals/milestones/${milestoneId}`),
  reorderMilestones: (goalId: number, milestoneIds: number[]) =>
    api.put(`/goals/${goalId}/milestones/order`, { milestoneIds }),
};

/** Water, steps and sleep for one day (dashboard trackers). */
export interface BodyDay {
  day: string;
  waterGlasses: number;
  steps: number;
  sleepMinutes: number;
  goals: { waterGoalGlasses: number; stepsGoal: number; sleepGoalMinutes: number };
}

export const bodyApi = {
  getDay: (day: string) => api.get<{ data: BodyDay }>(`/body/${day}`),
  updateDay: (day: string, data: Partial<Pick<BodyDay, "waterGlasses" | "steps" | "sleepMinutes">>) =>
    api.patch<{ data: BodyDay }>(`/body/${day}`, data),
  updateGoals: (data: Partial<BodyDay["goals"]>) => api.patch<{ data: BodyDay["goals"] }>("/body/goals", data),
};

export const notesApi = {
  getNotes: () => api.get("/notes"),
  createNote: (data: {
    title: string;
    content: string;
    color?: string;
    isPinned?: boolean;
    tags?: string[];
  }) => api.post("/notes", data),
  updateNote: (
    id: number,
    data: {
      title?: string;
      content?: string;
      color?: string;
      isPinned?: boolean;
      tags?: string[];
    },
  ) => api.patch(`/notes/${id}`, data),
  deleteNote: (id: number) => api.delete(`/notes/${id}`),
};

export const bookmarksApi = {
  getBookmarks: (category?: string) =>
    api.get("/bookmarks", { params: { category } }),
  createBookmark: (data: any) => api.post("/bookmarks", data),
  updateBookmark: (id: number, data: any) =>
    api.patch(`/bookmarks/${id}`, data),
  togglePin: (id: number) => api.post(`/bookmarks/${id}/pin`),
  deleteBookmark: (id: number) => api.delete(`/bookmarks/${id}`),
};

export const usersApi = {
  getProfile: () => api.get("/users/profile"),
  updateProfile: (data: any) => api.patch("/users/profile", data),
  getAllUsers: () => api.get("/users/all"),
  updateRoleTier: (id: number, data: any) =>
    api.patch(`/users/${id}/role-tier`, data),
};

export const analyticsApi = {
  getAnalytics: () => api.get("/analytics"),
  /** 12-month insights (Pro; Free gets { locked: true }). */
  getInsights: () => api.get("/analytics/insights"),
  /** XP and level by month (Pro; Free gets { locked: true }). */
  getLevels: () => api.get("/analytics/levels"),
};

export type ExportKind = "json" | "tasks.csv" | "money.csv" | "focus.csv";

/** Downloads one export file (Pro) through the browser's save dialog. */
export async function downloadExport(kind: ExportKind) {
  const res = await api.get(`/export/${kind}`, { responseType: "blob" });
  const name = /filename="([^"]+)"/.exec(String(res.headers["content-disposition"] || ""))?.[1] || `trymonkmode-${kind}`;
  const url = URL.createObjectURL(res.data as Blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const streakApi = {
  get: () => api.get("/streak"),
  repair: () => api.post("/streak/repair"),
};

export const blogsApi = {
  getPublicBlogs: (params?: {
    page?: number | string;
    limit?: number | string;
    search?: string;
    tag?: string;
  }) => api.get("/blogs", { params }),
  getBlogBySlug: (slug: string) => api.get(`/blogs/${slug}`),
  getAllBlogsAdmin: (params?: {
    page?: number | string;
    limit?: number | string;
    search?: string;
  }) => api.get("/blogs/admin/all", { params }),
  createBlog: (data: any) => api.post("/blogs", data),
  updateBlog: (id: number, data: any) => api.patch(`/blogs/${id}`, data),
  deleteBlog: (id: number) => api.delete(`/blogs/${id}`),
};

export const uploadApi = {
  uploadImage: (file: File, folder?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    if (folder) formData.append("folder", folder);
    return api.post("/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
  },
};

/** The message the backend sent with an error, or `fallback`. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  return (err as AxiosError<{ message?: string }>)?.response?.data?.message || fallback;
}

export const socialApi = {
  getProfile: () => api.get("/social/me"),
  updateProfile: (data: { statsVisibility: "public" | "private" }) =>
    api.patch("/social/me", data),
  resetInvite: () => api.post("/social/invite/reset"),
  previewInvite: (code: string) => api.get(`/social/invite/${encodeURIComponent(code)}`),
  joinInvite: (code: string) => api.post("/social/invite/join", { code }),
  getFriends: () => api.get("/social/friends"),
  sendRequest: (username: string) => api.post("/social/friends/requests", { username }),
  accept: (userId: number) => api.post(`/social/friends/${userId}/accept`),
  decline: (userId: number) => api.post(`/social/friends/${userId}/decline`),
  remove: (userId: number) => api.delete(`/social/friends/${userId}`),
  block: (userId: number) => api.post(`/social/friends/${userId}/block`),
  unblock: (userId: number) => api.post(`/social/friends/${userId}/unblock`),
  nudge: (userId: number) => api.post(`/social/friends/${userId}/nudge`),
  getLeaderboard: (params: { sort: LeaderboardSort; page: number; limit?: number }) =>
    api.get("/social/leaderboard", { params }),
};

export const challengesApi = {
  list: () => api.get("/challenges"),
  get: (id: number) => api.get(`/challenges/${id}`),
  create: (input: NewChallengeInput) => api.post("/challenges", input),
  join: (id: number) => api.post(`/challenges/${id}/join`),
  leave: (id: number) => api.post(`/challenges/${id}/leave`),
  checkIn: (id: number) => api.post(`/challenges/${id}/check-in`),
  remove: (id: number) => api.delete(`/challenges/${id}`),
  /** Pro: your own private challenge with invited friends. */
  createCustom: (input: NewChallengeInput & { memberIds: number[] }) => api.post("/challenges/custom", input),
  removeCustom: (id: number) => api.delete(`/challenges/custom/${id}`),
};

export const achievementsApi = {
  mine: () => api.get("/achievements"),
  /** `check` runs the full unlock check first (only needed when the app opens). */
  unseen: (check = false) => api.get("/achievements/unseen", { params: check ? { check: 1 } : undefined }),
  markSeen: (achievementIds: number[]) => api.post("/achievements/seen", { achievementIds }),
  // Admins
  adminList: () => api.get("/achievements/admin"),
  create: (input: AchievementInput) => api.post("/achievements/admin", input),
  update: (id: number, input: Partial<AchievementInput>) => api.patch(`/achievements/admin/${id}`, input),
  remove: (id: number) => api.delete(`/achievements/admin/${id}`),
};

export const groupsApi = {
  list: () => api.get("/groups"),
  get: (id: number) => api.get(`/groups/${id}`),
  create: (input: NewGroupInput) => api.post("/groups", input),
  update: (id: number, input: Partial<Omit<NewGroupInput, "memberIds">>) => api.patch(`/groups/${id}`, input),
  remove: (id: number) => api.delete(`/groups/${id}`),
  addMembers: (id: number, userIds: number[]) => api.post(`/groups/${id}/members`, { userIds }),
  removeMember: (id: number, userId: number) => api.delete(`/groups/${id}/members/${userId}`),
  live: (id: number) => api.get(`/groups/${id}/live`),
  startRoom: (id: number, durationMinutes: number) => api.post(`/groups/${id}/rooms`, { durationMinutes }),
  joinRoom: (id: number, roomId: number) => api.post(`/groups/${id}/rooms/${roomId}/join`),
};

export const aiApi = {
  me: () => api.get("/ai/me"),
  setConsent: (input: { journal?: boolean; finance?: boolean }) => api.patch("/ai/consent", input),
  breakdown: (input: { title: string; description?: string; existing?: string[] }) => api.post("/ai/tasks/breakdown", input),
  planDay: (input: { text: string; date?: string; dayStart?: string; dayEnd?: string }) => api.post("/ai/plan-day", input),
  weeklyReport: () => api.get("/ai/reports/weekly"),
  generateWeeklyReport: () => api.post("/ai/reports/weekly"),
  briefing: () => api.get("/ai/briefing"),
  habitCoach: () => api.get("/ai/habits/coach"),
  rescheduleOverdue: () => api.post("/ai/tasks/reschedule"),
  sortMatrix: (note?: string) => api.post("/ai/tasks/matrix", { note }),
  noteAssist: (noteId: number) => api.post(`/ai/notes/${noteId}/assist`),
  resourceSummary: (bookmarkId: number) => api.post(`/ai/resources/${bookmarkId}/summary`),
  organizeResources: () => api.post("/ai/resources/organize"),
  generateHabitCoach: () => api.post("/ai/habits/coach"),
  journalCompanion: (range: 7 | 30) => api.get("/ai/journal/companion", { params: { range } }),
  generateJournalCompanion: (range: 7 | 30) => api.post("/ai/journal/companion", { range }),
  financeSummary: (month?: string) => api.get("/ai/finance/summary", { params: { month } }),
  generateFinanceSummary: (month?: string) => api.post("/ai/finance/summary", { month }),
  goalRoadmap: (input: { goal: string; days: number; minutesPerDay: number; level?: "beginner" | "intermediate" | "advanced" }) =>
    api.post("/ai/goals/roadmap", input),
  admin: {
    stats: (month?: string) => api.get("/ai/admin/stats", { params: { month } }),
    users: (params: { month?: string; q?: string; limit?: number }) => api.get("/ai/admin/users", { params }),
    user: (id: number) => api.get(`/ai/admin/users/${id}`),
    grant: (input: { userId: number; credits: number; reason: string }) => api.post("/ai/admin/grants", input),
    config: () => api.get("/ai/admin/config"),
    updateConfig: (input: Partial<AiConfig>) => api.patch("/ai/admin/config", input),
    test: (input: { prompt: string; model: "fast" | "smart" }) => api.post("/ai/admin/test", input),
  },
};

export const calendarSyncApi = {
  enable: () => api.post("/calendar-sync"),
  disable: () => api.delete("/calendar-sync"),
};

export const searchApi = {
  search: (q: string) => api.get("/search", { params: { q } }),
};

export const moneyApi = {
  plan: () => api.get("/money/plan"),
  setBudget: (category: string, monthlyLimit: number) => api.put("/money/budgets", { category, monthlyLimit }),
  removeBudget: (category: string) => api.delete("/money/budgets", { data: { category } }),
  addSavings: (input: { name: string; emoji: string; target: number; saved?: number; deadline?: string | null }) => api.post("/money/savings", input),
  updateSavings: (id: number, input: { addAmount?: number; name?: string; target?: number }) => api.patch(`/money/savings/${id}`, input),
  removeSavings: (id: number) => api.delete(`/money/savings/${id}`),
  recurring: () => api.get("/money/recurring"),
  addRecurring: (input: { title: string; amount: number; type: "expense" | "income"; category: string; dayOfMonth: number }) => api.post("/money/recurring", input),
  updateRecurring: (id: number, input: { active?: boolean; amount?: number; dayOfMonth?: number }) => api.patch(`/money/recurring/${id}`, input),
  removeRecurring: (id: number) => api.delete(`/money/recurring/${id}`),
  report: () => api.get("/money/report"),
};

export const templatesApi = {
  list: () => api.get("/templates"),
  create: (input: { name: string; emoji: string; items: { title: string; priority?: string; dayOffset?: number; dueTime?: string; subtasks?: string[] }[] }) =>
    api.post("/templates", input),
  remove: (id: number) => api.delete(`/templates/${id}`),
  apply: (id: number, date: string) => api.post(`/templates/${id}/apply`, { date }),
};

export const billingApi = {
  config: () => api.get("/billing/config"),
  me: () => api.get("/billing/me"),
  subscribe: (planId: "pro_monthly" | "pro_yearly") => api.post("/billing/subscribe", { planId }),
  verify: (input: { paymentId: string; subscriptionId: string; signature: string }) => api.post("/billing/verify", input),
  cancel: () => api.post("/billing/cancel"),
};

export const focusApi = {
  getSessions: (days = 90) => api.get("/focus/sessions", { params: { days } }),
  createSession: (input: {
    durationMinutes: number;
    plannedMinutes: number;
    completed: boolean;
    mode: "pomodoro" | "stopwatch";
    tag: string;
    taskId?: number;
    notes?: string;
    startedAt: string;
    endedAt: string;
  }) => api.post("/focus/sessions", input),
  /** "Focusing now" for friends and groups. `endsAt` null = stopwatch. */
  setPresence: (endsAt: string | null) => api.put("/focus/presence", { endsAt }),
  clearPresence: () => api.delete("/focus/presence"),
  /** Weekly focus report (Pro). `weeksAgo` 0 = this week. */
  report: (weeksAgo = 0) => api.get("/focus/report", { params: { weeksAgo } }),
};

export const notificationsApi = {
  registerDeviceToken: (
    fcmToken: string,
    deviceType: "web" | "ios" | "android" = "web",
  ) =>
    api.post("/notifications/device-token", {
      fcmToken,
      deviceType,
      userAgent:
        typeof navigator !== "undefined" ? navigator.userAgent : undefined,
    }),
  removeDeviceToken: (fcmToken: string) =>
    api.delete("/notifications/device-token", { data: { fcmToken } }),
  getDeviceTokens: () => api.get("/notifications/device-tokens"),
  sendTestNotification: (title?: string, body?: string) =>
    api.post("/notifications/test", { title, body }),

  // In-app inbox
  getInbox: (params?: { limit?: number; before?: number }) =>
    api.get("/notifications/inbox", { params }),
  markRead: (ids?: number[]) => api.post("/notifications/inbox/read", { ids }),

  // Snooze / Done buttons on a notification
  action: (input: {
    action: "snooze" | "done";
    kind: "task" | "habit";
    refId: number;
    minutes?: number;
  }) => api.post("/notifications/action", input),

  // Admin
  getAdminStats: (days = 7) =>
    api.get("/notifications/admin/stats", { params: { days } }),
  broadcast: (input: {
    title: string;
    body: string;
    audience: "all" | "free" | "paid";
    moduleId?: string;
  }) => api.post("/notifications/admin/broadcast", input),
};

export interface InboxItem {
  id: number;
  title: string;
  body: string;
  type: string;
  data: Record<string, string>;
  readAt: string | null;
  createdAt: string;
}

export interface SystemFlag {
  id: number;
  key: string;
  value: string; // '1' (enabled) | '0' (disabled) or custom text
  description?: string;
  category: string;
  createdAt?: string;
  updatedAt?: string;
}

export const settingsApi = {
  getAllFlags: () => api.get("/settings"),
  getFlag: (key: string) => api.get(`/settings/${key}`),
  setFlag: (data: {
    key: string;
    value: string;
    description?: string;
    category?: string;
  }) => api.patch("/settings", data),
  createFlag: (data: {
    key: string;
    value: string;
    description?: string;
    category?: string;
  }) => api.post("/settings", data),
  updateFlag: (
    key: string,
    data: { value: string; description?: string; category?: string },
  ) => api.patch(`/settings/${key}`, data),
  deleteFlag: (key: string) => api.delete(`/settings/${key}`),
};
