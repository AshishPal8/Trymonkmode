import { ACCENT_STORAGE_KEY, DEFAULT_ACCENT, applyAccent, isAccentId, type AccentId } from "@/lib/themes";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { createEncryptedStorage } from "@/lib/encryptedStorage";
import { ThemeMode, UserProfile, ActiveModuleId } from "@/lib/types";
import { authApi, usersApi } from "@/lib/api";
import { soundFX, triggerCelebrationConfetti } from "@/lib/utils";
import { toast } from "@/components/ui/toast";

import {
  unregisterFCMDeviceToken,
  registerServiceWorker,
} from "@/lib/notifications";
import { requestAndRegisterFCMToken } from "@/lib/firebase";
import { useAnalyticsStore } from "./analyticsStore";

export const INITIAL_USER: UserProfile = {
  name: "",
  avatar: "",
  title: "-",
  bio: "",
  theme: "dark",
  favorites: [],
  timezone: "UTC",
  notificationsEnabled: true,
  emailNotifications: true,
  soundEffects: true,
  reminderLeadMinutes: 10,
  role: "user",
  planTier: "free",
  level: 1,
  xp: 0,
  xpToNextLevel: 1000,
  streak: 0,
  joinedDate: "",
};

export interface UserStoreState {
  isAuthenticated: boolean;
  isCheckingAuth: boolean;
  setIsAuthenticated: (val: boolean) => void;
  theme: ThemeMode;
  setTheme: (theme: ThemeMode, syncBackend?: boolean) => void;
  /** App accent colour (Pro). Saved to the server unless syncBackend is false. */
  setAccent: (accent: AccentId, syncBackend?: boolean) => void;
  toggleTheme: () => void;
  login: (user?: string, pass?: string) => boolean;
  logout: () => void;
  /**
   * Loads the signed-in user from the server. Calls made while one is running
   * share it. With `ifStale`, skipped if it ran in the last minute (public pages).
   */
  syncWithBackend: (options?: { ifStale?: boolean }) => Promise<void>;
  /** Internal: the actual /auth/me request. Use syncWithBackend. */
  loadProfileFromServer: () => Promise<void>;

  user: UserProfile;
  setUser: (user: UserProfile) => void;
  updateUserProfile: (data: Partial<UserProfile>) => void;
  toggleFavorite: (moduleId: ActiveModuleId) => void;
  addXP: (amount: number) => void;
}

/** One /auth/me at a time, and public pages reuse a result from the last minute. */
let syncInFlight: Promise<void> | null = null;
let lastSyncAt = 0;
const SYNC_FRESH_MS = 60_000;

/** Set on logout, so /app goes to the plain home page instead of opening login again. */
export const LOGGED_OUT_FLAG = "trymonk_logged_out";

export const useUserStore = create<UserStoreState>()(
  persist(
    (set, get) => ({
      isAuthenticated: false,
      isCheckingAuth: true,
      setIsAuthenticated: (val: boolean) =>
        set({ isAuthenticated: val, isCheckingAuth: false }),

      theme: "dark",
      setTheme: (themeMode, syncBackend = true) => {
        set((state) => ({
          theme: themeMode,
          user: { ...state.user, theme: themeMode },
        }));
        if (typeof window !== "undefined") {
          localStorage.setItem("trymonk_theme", themeMode);
          const root = document.documentElement;
          if (themeMode === "dark") {
            root.classList.add("dark");
            root.classList.remove("light");
            root.style.colorScheme = "dark";
          } else {
            root.classList.remove("dark");
            root.classList.add("light");
            root.style.colorScheme = "light";
          }
          root.setAttribute("data-theme", themeMode);
        }
        if (syncBackend) {
          usersApi.updateProfile({ theme: themeMode }).catch(() => {});
        }
      },
      setAccent: (accent, syncBackend = true) => {
        set((state) => ({ user: { ...state.user, accent } }));
        if (typeof window !== "undefined") {
          try {
            localStorage.setItem(ACCENT_STORAGE_KEY, accent);
          } catch {}
          // Only the app is themed; the public pages keep the brand blue.
          if (window.location.pathname.startsWith("/app")) applyAccent(accent);
        }
        if (syncBackend) {
          usersApi.updateProfile({ accent }).catch(() => {});
        }
      },
      toggleTheme: () => {
        const next = get().theme === "dark" ? "light" : "dark";
        get().setTheme(next, true);
      },

      login: () => {
        set({ isAuthenticated: true, isCheckingAuth: false });
        return true;
      },

      logout: async () => {
        const refreshToken =
          typeof window !== "undefined"
            ? localStorage.getItem("trymonk_refresh_token") ||
              localStorage.getItem("aura_refresh_token") ||
              undefined
            : undefined;

        try {
          await authApi.logout(refreshToken);
        } catch {
          // ignore network errors on logout
        }

        if (typeof window !== "undefined") {
          localStorage.removeItem("trymonk_token");
          localStorage.removeItem("trymonk_access_token");
          localStorage.removeItem("trymonk_refresh_token");
          localStorage.removeItem("trymonk_user_store");
          localStorage.removeItem(ACCENT_STORAGE_KEY);
          sessionStorage.setItem(LOGGED_OUT_FLAG, "1");
        }

        await unregisterFCMDeviceToken();

        set({
          isAuthenticated: false,
          isCheckingAuth: false,
          user: INITIAL_USER,
        });

        toast.info("Logged out successfully.");
      },

      user: INITIAL_USER,
      setUser: (user: UserProfile) => set({ user }),

      updateUserProfile: (data: Partial<UserProfile>) => {
        const current = get().user;
        const updated = { ...current, ...data };
        set({
          user: updated,
          ...(data.theme ? { theme: data.theme } : {}),
        });

        if (data.theme) {
          get().setTheme(data.theme, false);
        }

        usersApi
          .updateProfile({
            name: data.name,
            title: data.title,
            bio: data.bio,
            avatar: data.avatar,
            timezone: data.timezone,
            theme: data.theme,
            favorites: data.favorites,
            notificationsEnabled: data.notificationsEnabled,
            emailNotifications: data.emailNotifications,
            soundEffects: data.soundEffects,
            reminderLeadMinutes: data.reminderLeadMinutes,
            notifyTaskReminders: data.notifyTaskReminders,
            notifyEventReminders: data.notifyEventReminders,
            notifyHabitReminders: data.notifyHabitReminders,
            restDays: data.restDays,
          })
          .then(() => {
            // Rest days change how the streak is counted.
            if (data.restDays !== undefined) useAnalyticsStore.getState().fetchAnalytics();
          })
          .catch(() => {});
      },

      toggleFavorite: (moduleId: ActiveModuleId) => {
        const current = get().user?.favorites || [];
        const exists = current.includes(moduleId);
        const updated = exists
          ? current.filter((id) => id !== moduleId)
          : [...current, moduleId];

        set((state) => ({
          user: { ...state.user, favorites: updated },
        }));

        usersApi.updateProfile({ favorites: updated }).catch(() => {});
      },

      addXP: (amount: number) => {
        const current = get().user;
        const newXP = current.xp + amount;
        let newLevel = current.level;
        let newTarget = current.xpToNextLevel;

        if (newXP >= newTarget) {
          newLevel += 1;
          // Each level needs 30% more XP than the last (same rule as the server).
          newTarget = newTarget + Math.floor(1000 * Math.pow(1.3, newLevel - 1));
          soundFX.playCheckSound();
          triggerCelebrationConfetti();
          toast.success(`Level Up! You reached Level ${newLevel}`);
        }

        set({
          user: {
            ...current,
            xp: newXP,
            level: newLevel,
            xpToNextLevel: newTarget,
          },
        });
      },

      syncWithBackend: ({ ifStale = false } = {}) => {
        if (ifStale && Date.now() - lastSyncAt < SYNC_FRESH_MS) return Promise.resolve();
        syncInFlight ??= get()
          .loadProfileFromServer()
          .finally(() => {
            syncInFlight = null;
            lastSyncAt = Date.now();
          });
        return syncInFlight;
      },

      loadProfileFromServer: async () => {
        try {
          const profileRes = await authApi.getMe().catch(() => null);
          if (profileRes?.data?.data) {
            const u = profileRes.data.data;

            const userTheme =
              u.theme === "light" || u.theme === "dark" ? u.theme : get().theme;
            get().setTheme(userTheme, false);

            const clientTz = typeof Intl !== 'undefined' ? Intl.DateTimeFormat().resolvedOptions().timeZone : 'UTC';
            const userTz = u.timezone && u.timezone !== 'UTC' ? u.timezone : clientTz;

            // Save the browser's timezone once (skip when it is UTC too: nothing would change).
            if ((!u.timezone || u.timezone === 'UTC') && clientTz !== 'UTC') {
              usersApi.updateProfile({ timezone: clientTz }).catch(() => {});
            }

            set({
              isAuthenticated: true,
              isCheckingAuth: false,
              user: {
                name: u.name || "",
                email: u.email || "",
                avatar: u.avatar || "",
                title: u.title || "-",
                bio: u.bio || "",
                theme: userTheme,
                favorites: u.favorites || [],
                timezone: userTz,
                notificationsEnabled: u.notificationsEnabled ?? true,
                emailNotifications: u.emailNotifications ?? true,
                soundEffects: u.soundEffects ?? true,
                reminderLeadMinutes: u.reminderLeadMinutes ?? 10,
                notifyTaskReminders: u.notifyTaskReminders ?? true,
                notifyEventReminders: u.notifyEventReminders ?? true,
                notifyHabitReminders: u.notifyHabitReminders ?? true,
                restDays: Array.isArray(u.restDays) ? u.restDays : [],
                role: u.role || "user",
                planTier: u.planTier || "free",
                accent: isAccentId(u.accent) ? u.accent : DEFAULT_ACCENT,
                avatarFrame: u.avatarFrame || "none",
                weeklyFocusGoalMinutes: u.weeklyFocusGoalMinutes ?? null,
                calendarFeedToken: u.calendarFeedToken ?? null,
                level: u.level || 1,
                xp: u.xp || 0,
                // The server works the level out from XP (total XP needed for the next level).
                xpToNextLevel: u.nextLevelXp ?? Math.floor(1000 * Math.pow(1.3, (u.level || 1) - 1)),
                levelStartXp: u.levelStartXp ?? 0,
                pomodoro: u.pomodoro,
                streak: u.streak || 0,
                joinedDate: u.createdAt
                  ? new Date(u.createdAt).toLocaleDateString("en-US", {
                      month: "short",
                      year: "numeric",
                    })
                  : "Recent",
              },
            });

            // Refresh the FCM token silently, only if permission was already
            // granted. Asking for permission is left to the in-app banner.
            if (
              typeof window !== "undefined" &&
              (u.notificationsEnabled ?? true) &&
              "Notification" in window &&
              Notification.permission === "granted"
            ) {
              requestAndRegisterFCMToken().catch(() => {});
            }
          } else {
            set({ isAuthenticated: false, isCheckingAuth: false });
          }
        } catch {
          set({ isAuthenticated: false, isCheckingAuth: false });
        }
      },
    }),
    {
      name: "trymonk_user_store",
      storage: createEncryptedStorage(),
      // "Checking sign-in" always starts fresh on page load: a saved `false`
      // made /app send people away before their session was checked.
      partialize: (state) =>
        Object.fromEntries(Object.entries(state).filter(([key]) => key !== "isCheckingAuth")) as Partial<UserStoreState>,
    },
  ),
);

// Keep the streak shown in the sidebar/header in step with the live streak
// from analytics (the profile's copy is only loaded at sign-in).
useAnalyticsStore.subscribe((state) => {
  const live = state.analyticsData?.streak;
  const { user, setUser } = useUserStore.getState();
  if (typeof live === "number" && user.streak !== live) setUser({ ...user, streak: live });
});
