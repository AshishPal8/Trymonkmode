import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { customAsyncStorage } from "../lib/storage";
import { api, apiErrorMessage } from "../lib/api";
import {
  isNetworkError,
  mutate,
  onCreated,
  onSynced,
  syncNow,
  tempId,
  useSyncStore,
} from "../lib/offline";
import { toast } from "../components/ui/Toast";

export interface ListState<T extends { id: number }> {
  items: T[];
  loading: boolean;
  error: string | null;
  load: () => Promise<void>;
  add: (body: Record<string, unknown>) => Promise<T | null>;
  update: (
    id: number,
    patch: Partial<T> & Record<string, unknown>,
  ) => Promise<void>;
  remove: (id: number) => Promise<void>;
  /** Replace the list locally (used by custom actions). */
  setItems: (items: T[]) => void;
}

/**
 * A server-backed list (notes, events, goals …) that is saved on the phone
 * and keeps working offline. `path` is the API path, e.g. "/notes".
 */
export function makeListStore<T extends { id: number }>(opts: {
  key: string;
  entity: string;
  path: string;
  /** GET url when it differs from `path` (e.g. "/finance?timeframe=all"). */
  listUrl?: string;
  /** Pull the array out of the GET response data. */
  pickList?: (data: any) => any[];
  map: (raw: any) => T;
  label: string;
  /** Newest first by default. */
  prepend?: boolean;
}) {
  const store = create<ListState<T>>()(
    persist(
      (set, get) => ({
        items: [],
        loading: false,
        error: null,

        setItems: (items) => set({ items }),

        load: async () => {
          set({ loading: true, error: null });
          try {
            if (useSyncStore.getState().queue.length) await syncNow();
            if (useSyncStore.getState().queue.length) return;
            const res = await api.get(opts.listUrl ?? opts.path);
            const raw = opts.pickList
              ? opts.pickList(res.data?.data)
              : res.data?.data;
            set({ items: (Array.isArray(raw) ? raw : []).map(opts.map) });
          } catch (err) {
            if (!isNetworkError(err))
              set({
                error: apiErrorMessage(
                  err,
                  `Couldn't load your ${opts.label}.`,
                ),
              });
          } finally {
            set({ loading: false });
          }
        },

        add: async (body) => {
          const tmp = tempId();
          const local = opts.map({
            ...body,
            id: tmp,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          });
          set({
            items:
              opts.prepend === false
                ? [...get().items, local]
                : [local, ...get().items],
          });
          try {
            const r = await mutate("post", opts.path, body, {
              entity: opts.entity,
              tempId: tmp,
            });
            if (r.data) {
              const real = opts.map(r.data);
              set({ items: get().items.map((x) => (x.id === tmp ? real : x)) });
              return real;
            }
            return local;
          } catch (err) {
            set({ items: get().items.filter((x) => x.id !== tmp) });
            toast.error(apiErrorMessage(err, `Couldn't save it.`));
            return null;
          }
        },

        update: async (id, patch) => {
          const before = get().items;
          set({
            items: before.map((x) => (x.id === id ? { ...x, ...patch } : x)),
          });
          try {
            const r = await mutate("patch", `${opts.path}/${id}`, patch);
            if (r.data && typeof r.data === "object" && "id" in r.data)
              set({
                items: get().items.map((x) =>
                  x.id === id ? opts.map(r.data) : x,
                ),
              });
          } catch (err) {
            set({ items: before });
            toast.error(apiErrorMessage(err, "Couldn't save the change."));
          }
        },

        remove: async (id) => {
          const before = get().items;
          set({ items: before.filter((x) => x.id !== id) });
          try {
            await mutate("delete", `${opts.path}/${id}`);
          } catch (err) {
            set({ items: before });
            toast.error(apiErrorMessage(err, "Couldn't delete it."));
          }
        },
      }),
      {
        name: opts.key,
        storage: createJSONStorage(() => customAsyncStorage),
        partialize: (s) => ({ items: s.items }),
      },
    ),
  );

  onCreated(opts.entity, (tmp, data) => {
    store.setState({
      items: store
        .getState()
        .items.map((x) => (x.id === tmp ? opts.map(data) : x)),
    });
  });
  onSynced(() => {
    store.getState().load();
  });
  return store;
}
