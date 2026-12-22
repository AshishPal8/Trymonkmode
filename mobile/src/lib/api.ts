import axios from "axios";
import { safeStorage } from "./storage";
import { timeZone } from "./date";

// Production Google Cloud Run backend URL & local dev fallback
const LOCAL_URL = "http://localhost:4000/api/v1";
const CLOUD_RUN_URL =
  "https://trymonkmode-backend-177539415888.asia-south1.run.app/api/v1";
// EXPO_PUBLIC_API_URL overrides it (e.g. a test server).
export const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL || (__DEV__ ? LOCAL_URL : CLOUD_RUN_URL);

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    "Content-Type": "application/json",
  },
  timeout: 15000,
});

// Attach JWT access token to requests
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await safeStorage.getItem("auth_access_token");
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      // The server counts "today" in the user's own timezone.
      config.headers["x-timezone"] = timeZone();
    } catch {}
    return config;
  },
  (error) => Promise.reject(error),
);

// Auto-handle 401 token refresh if needed
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = await safeStorage.getItem("auth_refresh_token");
        if (refreshToken) {
          const res = await axios.post(`${API_BASE_URL}/auth/refresh-token`, {
            refreshToken,
          });
          const { accessToken, refreshToken: newRefreshToken } = res.data.data;
          await safeStorage.setItem("auth_access_token", accessToken);
          if (newRefreshToken) {
            await safeStorage.setItem("auth_refresh_token", newRefreshToken);
          }
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
          return api(originalRequest);
        }
      } catch {
        await safeStorage.removeItem("auth_access_token");
        await safeStorage.removeItem("auth_refresh_token");
      }
    }
    return Promise.reject(error);
  },
);

export const authApi = {
  sendOtp: (email: string, name?: string, mode: "login" | "signup" = "login") =>
    api.post("/auth/send-otp", { email, name, mode }),
  verifyOtp: (email: string, otp: string) =>
    api.post("/auth/verify-otp", { email, otp }),
  getMe: () => api.get("/auth/me"),
  logout: (refreshToken?: string) => api.post("/auth/logout", { refreshToken }),
  getGoogleAuthUrl: (redirectUrl?: string) => {
    const root = API_BASE_URL.replace(/\/api\/v1\/?$/, "");
    const query = redirectUrl
      ? `?redirect=${encodeURIComponent(redirectUrl)}&platform=mobile`
      : "?platform=mobile";
    return `${root}/api/google${query}`;
  },
  googleNativeAuth: (data: { accessToken?: string; profile?: any }) =>
    api.post("/auth/google/native", data),
};

export const tasksApi = {
  list: () => api.get("/tasks"),
  create: (data: Record<string, unknown>) => api.post("/tasks", data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/tasks/${id}`, data),
  /** Done/undone. Returns { task, xpGained, nextTask, unblocked }. */
  toggle: (id: number) => api.post(`/tasks/${id}/toggle`),
  remove: (id: number) => api.delete(`/tasks/${id}`),
};

/** Task templates and routines (Monk Pro; the server checks the plan). */
export const templatesApi = {
  /** Returns { mine, starters }. */
  list: () => api.get("/templates"),
  create: (input: {
    name: string;
    emoji: string;
    items: Record<string, unknown>[];
  }) => api.post("/templates", input),
  remove: (id: number) => api.delete(`/templates/${id}`),
  /** Adds the template's tasks starting on `date` (YYYY-MM-DD). */
  apply: (id: number, date: string) =>
    api.post(`/templates/${id}/apply`, { date }),
};

export const habitsApi = {
  list: () => api.get("/habits"),
  create: (data: Record<string, unknown>) => api.post("/habits", data),
  update: (id: number, data: Record<string, unknown>) =>
    api.patch(`/habits/${id}`, data),
  /** Check in / undo for one day. Returns { habit, checkedIn, xpGained }. */
  checkIn: (id: number, date: string) =>
    api.post(`/habits/${id}/check-in`, { date }),
  remove: (id: number) => api.delete(`/habits/${id}`),
};

export const focusApi = {
  sessions: (days = 30) => api.get("/focus/sessions", { params: { days } }),
  save: (input: {
    durationMinutes: number;
    plannedMinutes: number;
    completed: boolean;
    mode: "pomodoro" | "stopwatch";
    tag: string;
    taskId?: number;
    startedAt: string;
    endedAt: string;
  }) => api.post("/focus/sessions", input),
  /** "Focusing now" for friends. `endsAt` null = stopwatch. */
  setPresence: (endsAt: string | null) =>
    api.put("/focus/presence", { endsAt }),
  clearPresence: () => api.delete("/focus/presence"),
};

export const usersApi = {
  updateProfile: (data: Record<string, unknown>) =>
    api.patch("/users/profile", data),
};

/** A readable message from an API error. */
export function apiErrorMessage(err: unknown, fallback: string): string {
  const e = err as {
    response?: { data?: { message?: string } };
    message?: string;
  };
  const msg = e?.response?.data?.message;
  if (msg) return msg;
  if (e?.message?.includes("Network"))
    return "Can't reach the server. Check your internet.";
  return fallback;
}

/** True when the server says this needs Monk Pro. */
export function isUpgradeError(err: unknown): boolean {
  const e = err as { response?: { status?: number; data?: { code?: string } } };
  return e?.response?.data?.code === "UPGRADE_REQUIRED";
}
