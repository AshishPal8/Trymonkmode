import { create } from "zustand";
import type { AiCreditBalance, MyAi } from "@/lib/types";
import { aiApi } from "@/lib/api";

export interface AiStoreState {
  /** Credits, feature costs and consent (loaded when an AI screen opens). */
  me: MyAi | null;
  isPlannerOpen: boolean;
  loadMe: (force?: boolean) => Promise<void>;
  /** After an AI call: the server sends the new balance back. */
  setCredits: (credits: AiCreditBalance) => void;
  openPlanner: () => void;
  closePlanner: () => void;
}

const FRESH_MS = 60_000;
let loadedAt = 0;
let inFlight: Promise<void> | null = null;

export const useAiStore = create<AiStoreState>()((set, get) => ({
  me: null,
  isPlannerOpen: false,

  loadMe: (force = false) => {
    if (!force && get().me && Date.now() - loadedAt < FRESH_MS) return Promise.resolve();
    inFlight ??= aiApi
      .me()
      .then((res) => {
        loadedAt = Date.now();
        set({ me: res.data.data });
      })
      .catch(() => {})
      .finally(() => {
        inFlight = null;
      });
    return inFlight;
  },

  setCredits: (credits) => {
    const me = get().me;
    if (me) set({ me: { ...me, credits } });
  },

  openPlanner: () => {
    set({ isPlannerOpen: true });
    get().loadMe();
  },
  closePlanner: () => set({ isPlannerOpen: false }),
}));

/** Credits a feature costs, from the loaded settings. */
export const featureCost = (me: MyAi | null, key: string) => me?.features.find((f) => f.key === key);
