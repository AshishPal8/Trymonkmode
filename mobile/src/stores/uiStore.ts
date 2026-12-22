import { create } from "zustand";

export type QuickTab = "task" | "note" | "habit" | "event" | "expense" | "goal";

interface UIState {
  quickCreate: QuickTab | null;
  appsOpen: boolean;
  profileOpen: boolean;
  openQuickCreate: (tab?: QuickTab) => void;
  closeQuickCreate: () => void;
  setAppsOpen: (v: boolean) => void;
  setProfileOpen: (v: boolean) => void;
}

/** App-wide sheets: Quick create, the Apps drawer, Profile. */
export const useUIStore = create<UIState>()((set) => ({
  quickCreate: null,
  appsOpen: false,
  profileOpen: false,
  openQuickCreate: (tab = "task") => set({ quickCreate: tab }),
  closeQuickCreate: () => set({ quickCreate: null }),
  setAppsOpen: (appsOpen) => set({ appsOpen }),
  setProfileOpen: (profileOpen) => set({ profileOpen }),
}));
