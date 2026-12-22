import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { safeStorage, customAsyncStorage } from "../lib/storage";
import { UserProfile } from "../lib/types";
import { authApi, usersApi } from "../lib/api";
import { hapticFeedback } from "../lib/haptics";

export const INITIAL_USER: UserProfile = {
  name: "",
  avatar: null,
  level: 1,
  xp: 0,
  levelStartXp: 0,
  nextLevelXp: 1000,
  streak: 0,
  planTier: "free",
  accent: "cobalt",
};

interface UserState {
  user: UserProfile;
  isAuthenticated: boolean;
  isCheckingAuth: boolean;
  theme: "dark" | "light";
  setTheme: (theme: "dark" | "light") => void;
  toggleTheme: () => void;
  checkAuthSession: () => Promise<void>;
  /** Re-reads the profile (XP, level, streak, plan) from the server. */
  refreshProfile: () => Promise<void>;
  /** Shows XP right away; the server's number arrives with the next refresh. */
  addXP: (amount: number) => void;
  updateProfile: (
    data: Partial<UserProfile> & Record<string, unknown>,
  ) => Promise<void>;
  setUser: (user: UserProfile) => void;
  loginWithTokens: (
    user: UserProfile,
    accessToken: string,
    refreshToken?: string,
  ) => Promise<void>;
  logout: () => Promise<void>;
}

let refreshTimer: ReturnType<typeof setTimeout> | null = null;

export const useUserStore = create<UserState>()(
  persist(
    (set, get) => ({
      user: INITIAL_USER,
      isAuthenticated: false,
      isCheckingAuth: true,
      theme: "dark",

      setTheme: (theme) => {
        set({ theme });
        hapticFeedback.light();
        usersApi.updateProfile({ theme }).catch(() => {});
      },

      toggleTheme: () =>
        get().setTheme(get().theme === "dark" ? "light" : "dark"),

      refreshProfile: async () => {
        try {
          const res = await authApi.getMe();
          const me = res.data?.data as UserProfile | undefined;
          if (me) set({ user: { ...get().user, ...me } });
        } catch {}
      },

      checkAuthSession: async () => {
        const token = await safeStorage.getItem("auth_access_token");
        if (!token) {
          set({ isAuthenticated: false, isCheckingAuth: false });
          return;
        }
        // We have a session: show the app now, refresh the profile behind it.
        set({ isAuthenticated: true, isCheckingAuth: false });
        try {
          const res = await authApi.getMe();
          const me = res.data?.data as UserProfile | undefined;
          if (me)
            set({
              user: { ...get().user, ...me },
              theme: me.theme === "light" ? "light" : "dark",
            });
        } catch (err) {
          const status = (err as { response?: { status?: number } })?.response
            ?.status;
          // Refresh token also failed: the session is gone.
          if (status === 401) {
            await safeStorage.removeItem("auth_access_token");
            await safeStorage.removeItem("auth_refresh_token");
            set({ isAuthenticated: false, user: INITIAL_USER });
          }
        }
      },

      loginWithTokens: async (user, accessToken, refreshToken) => {
        if (accessToken)
          await safeStorage.setItem("auth_access_token", accessToken);
        if (refreshToken)
          await safeStorage.setItem("auth_refresh_token", refreshToken);
        set({
          user: { ...INITIAL_USER, ...user },
          isAuthenticated: true,
          isCheckingAuth: false,
        });
        hapticFeedback.success();
        get().refreshProfile();
      },

      logout: async () => {
        try {
          const refreshToken = await safeStorage.getItem("auth_refresh_token");
          await authApi.logout(refreshToken || undefined);
        } catch {}
        await safeStorage.removeItem("auth_access_token");
        await safeStorage.removeItem("auth_refresh_token");
        set({
          user: INITIAL_USER,
          isAuthenticated: false,
          isCheckingAuth: false,
        });
        hapticFeedback.light();
      },

      addXP: (amount) => {
        if (!amount) return;
        const u = get().user;
        set({ user: { ...u, xp: u.xp + amount } });
        if (refreshTimer) clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => get().refreshProfile(), 1500);
      },

      updateProfile: async (data) => {
        set({ user: { ...get().user, ...(data as Partial<UserProfile>) } });
        await usersApi.updateProfile(data);
      },

      setUser: (user) => set({ user, isAuthenticated: true }),
    }),
    {
      name: "trymonk_user_store",
      storage: createJSONStorage(() => customAsyncStorage),
      // Only keep what helps the app open fast; auth state is re-checked each launch.
      partialize: (s) => ({ user: s.user, theme: s.theme }),
    },
  ),
);
