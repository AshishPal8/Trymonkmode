import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { customAsyncStorage } from "../lib/storage";
import { api, apiErrorMessage } from "../lib/api";
import { isNetworkError, mutate } from "../lib/offline";
import { toast } from "../components/ui/Toast";

// ── Types (shapes from the API) ──────────────────────────────────────────────

export interface PublicUser {
  id: number;
  name: string;
  username: string | null;
  avatar: string | null;
  avatarFrame?: string;
}
export interface FriendStats {
  streak: number;
  xp: number;
  level: number;
  weekFocusMinutes: number;
  focusingUntil: string | null;
}
export interface Friend extends PublicUser {
  since: string;
  stats: FriendStats | null;
}
export interface FriendRequest extends PublicUser {
  sentAt: string;
}
export interface SocialMe {
  username: string | null;
  inviteCode: string | null;
  statsVisibility: "public" | "private";
  referralCount: number;
}
export type LeaderSort = "xp" | "streak" | "focus";
export interface LeaderRow {
  rank: number;
  user: PublicUser;
  stats: {
    xp: number;
    level: number;
    streak: number;
    weekFocusMinutes: number;
  };
}
export interface Challenge {
  id: number;
  title: string;
  description: string;
  emoji: string;
  dailyTarget: number;
  durationDays: number;
  startDate: string;
  endDate: string;
  metric: string;
  metricLabel: string;
  phase: "upcoming" | "active" | "ended";
  dayNumber: number;
  memberCount: number;
  myStanding?: {
    daysDone: number;
    totalValue: number;
    todayValue: number;
    streak: number;
  };
}
export interface ChallengeDetail extends Challenge {
  isMember: boolean;
  isPrivate: boolean;
  isOwner: boolean;
  canCheckIn: boolean;
  leaderboard: {
    user: PublicUser;
    standing: {
      daysDone: number;
      totalValue: number;
      todayValue: number;
      streak: number;
    };
    rank: number;
  }[];
}
export interface Badge {
  id: number;
  title: string;
  description: string;
  emoji: string;
  rarity: "common" | "rare" | "epic" | "legendary";
  threshold: number;
  unit: string;
  unlockedAt: string | null;
  current: number;
  progress: number;
}

const quiet = (err: unknown, fallback: string) => {
  if (!isNetworkError(err)) toast.error(apiErrorMessage(err, fallback));
};
const needOnline = (err: unknown, fallback: string) => {
  toast.error(
    isNetworkError(err)
      ? "You're offline. Try again when you're back online."
      : apiErrorMessage(err, fallback),
  );
};

// ── Friends + leaderboard ────────────────────────────────────────────────────

interface SocialState {
  me: SocialMe | null;
  friends: Friend[];
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
  boards: Partial<
    Record<
      LeaderSort,
      { items: LeaderRow[]; me: LeaderRow | null; total: number }
    >
  >;
  loading: boolean;
  load: () => Promise<void>;
  loadBoard: (sort: LeaderSort) => Promise<void>;
  sendRequest: (username: string) => Promise<boolean>;
  respond: (userId: number, accept: boolean) => Promise<void>;
  removeFriend: (userId: number) => Promise<void>;
  nudge: (userId: number) => Promise<void>;
  setVisibility: (v: "public" | "private") => Promise<void>;
  resetInvite: () => Promise<void>;
}

export const useSocialStore = create<SocialState>()(
  persist(
    (set, get) => ({
      me: null,
      friends: [],
      incoming: [],
      outgoing: [],
      boards: {},
      loading: false,

      load: async () => {
        set({ loading: true });
        try {
          const [me, fr] = await Promise.all([
            api.get("/social/me"),
            api.get("/social/friends"),
          ]);
          const f = fr.data?.data ?? {};
          set({
            me: me.data?.data ?? null,
            friends: f.friends ?? [],
            incoming: f.incoming ?? [],
            outgoing: f.outgoing ?? [],
          });
        } catch (err) {
          quiet(err, "Couldn't load your friends.");
        } finally {
          set({ loading: false });
        }
      },

      loadBoard: async (sort) => {
        try {
          const res = await api.get("/social/leaderboard", {
            params: { sort, page: 1, limit: 50 },
          });
          const d = res.data?.data ?? {};
          set({
            boards: {
              ...get().boards,
              [sort]: {
                items: d.items ?? [],
                me: d.me ?? null,
                total: d.total ?? 0,
              },
            },
          });
        } catch (err) {
          quiet(err, "Couldn't load the leaderboard.");
        }
      },

      sendRequest: async (username) => {
        try {
          await api.post("/social/friends/requests", {
            username: username.trim().replace(/^@/, ""),
          });
          toast.success("Friend request sent ✓");
          get().load();
          return true;
        } catch (err) {
          needOnline(err, "Couldn't send the request.");
          return false;
        }
      },

      respond: async (userId, accept) => {
        const before = { incoming: get().incoming };
        set({ incoming: get().incoming.filter((r) => r.id !== userId) });
        try {
          await api.post(
            `/social/friends/${userId}/${accept ? "accept" : "decline"}`,
          );
          if (accept) toast.success("You're now friends 🤝");
          get().load();
        } catch (err) {
          set(before);
          needOnline(err, "Couldn't answer the request.");
        }
      },

      removeFriend: async (userId) => {
        const before = { friends: get().friends };
        set({
          friends: get().friends.filter((f) => f.id !== userId),
          outgoing: get().outgoing.filter((f) => f.id !== userId),
        });
        try {
          await api.delete(`/social/friends/${userId}`);
        } catch (err) {
          set(before);
          needOnline(err, "Couldn't remove them.");
        }
      },

      nudge: async (userId) => {
        try {
          await api.post(`/social/friends/${userId}/nudge`);
          toast.success("Nudge sent 👋");
        } catch (err) {
          needOnline(err, "Couldn't send the nudge.");
        }
      },

      setVisibility: async (statsVisibility) => {
        const me = get().me;
        if (me) set({ me: { ...me, statsVisibility } });
        try {
          await api.patch("/social/me", { statsVisibility });
        } catch (err) {
          if (me) set({ me });
          needOnline(err, "Couldn't change that.");
        }
      },

      resetInvite: async () => {
        try {
          const res = await api.post("/social/invite/reset");
          const me = get().me;
          if (me)
            set({
              me: {
                ...me,
                inviteCode: res.data?.data?.inviteCode ?? me.inviteCode,
              },
            });
          get().load();
        } catch (err) {
          needOnline(err, "Couldn't make a new link.");
        }
      },
    }),
    {
      name: "trymonk_social_v1",
      storage: createJSONStorage(() => customAsyncStorage),
      partialize: ({ me, friends, incoming, outgoing, boards }) => ({
        me,
        friends,
        incoming,
        outgoing,
        boards,
      }),
    },
  ),
);

// ── Challenges ───────────────────────────────────────────────────────────────

interface ChallengeState {
  joined: Challenge[];
  available: Challenge[];
  details: Record<number, ChallengeDetail>;
  loading: boolean;
  load: () => Promise<void>;
  loadDetail: (id: number) => Promise<void>;
  join: (id: number) => Promise<void>;
  leave: (id: number) => Promise<void>;
  checkIn: (id: number) => Promise<void>;
}

export const useChallengeStore = create<ChallengeState>()(
  persist(
    (set, get) => ({
      joined: [],
      available: [],
      details: {},
      loading: false,

      load: async () => {
        set({ loading: true });
        try {
          const res = await api.get("/challenges");
          const d = res.data?.data ?? {};
          set({ joined: d.joined ?? [], available: d.available ?? [] });
        } catch (err) {
          quiet(err, "Couldn't load challenges.");
        } finally {
          set({ loading: false });
        }
      },

      loadDetail: async (id) => {
        try {
          const res = await api.get(`/challenges/${id}`);
          set({ details: { ...get().details, [id]: res.data.data } });
        } catch (err) {
          quiet(err, "Couldn't load the challenge.");
        }
      },

      join: async (id) => {
        try {
          await api.post(`/challenges/${id}/join`);
          toast.success("You're in! 💪");
          await Promise.all([get().load(), get().loadDetail(id)]);
        } catch (err) {
          needOnline(err, "Couldn't join.");
        }
      },

      leave: async (id) => {
        try {
          await api.post(`/challenges/${id}/leave`);
          await Promise.all([get().load(), get().loadDetail(id)]);
        } catch (err) {
          needOnline(err, "Couldn't leave.");
        }
      },

      // Works offline: the check-in is queued and sent later.
      checkIn: async (id) => {
        const bump = (c: Challenge): Challenge =>
          c.id === id && c.myStanding
            ? {
                ...c,
                myStanding: {
                  ...c.myStanding,
                  todayValue: c.myStanding.todayValue + 1,
                  daysDone: c.myStanding.todayValue
                    ? c.myStanding.daysDone
                    : c.myStanding.daysDone + 1,
                },
              }
            : c;
        set({ joined: get().joined.map(bump) });
        try {
          const r = await mutate("post", `/challenges/${id}/check-in`);
          toast.success(
            r.queued ? "Checked in (will sync when online)" : "Checked in ✓",
          );
          if (!r.queued)
            await Promise.all([get().load(), get().loadDetail(id)]);
        } catch (err) {
          get().load();
          toast.error(apiErrorMessage(err, "Couldn't check in."));
        }
      },
    }),
    {
      name: "trymonk_challenges_v1",
      storage: createJSONStorage(() => customAsyncStorage),
      partialize: ({ joined, available, details }) => ({
        joined,
        available,
        details,
      }),
    },
  ),
);

// ── Badges ───────────────────────────────────────────────────────────────────

interface BadgeState {
  items: Badge[];
  unlockedCount: number;
  total: number;
  load: () => Promise<void>;
}

export const useBadgeStore = create<BadgeState>()(
  persist(
    (set) => ({
      items: [],
      unlockedCount: 0,
      total: 0,
      load: async () => {
        try {
          const res = await api.get("/achievements");
          const d = res.data?.data ?? {};
          set({
            items: d.items ?? [],
            unlockedCount: d.unlockedCount ?? 0,
            total: d.total ?? 0,
          });
        } catch (err) {
          quiet(err, "Couldn't load badges.");
        }
      },
    }),
    {
      name: "trymonk_badges_v1",
      storage: createJSONStorage(() => customAsyncStorage),
      partialize: ({ items, unlockedCount, total }) => ({
        items,
        unlockedCount,
        total,
      }),
    },
  ),
);
