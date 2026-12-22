/**
 * Offline support.
 *
 * Reads: every store keeps its last data on the phone, so screens open with
 * no internet.
 * Writes: `mutate()` sends the change now when online. With no internet it
 * saves the change in a queue (kept on the phone) and sends it, in order,
 * as soon as the phone is back online. Things created offline get a
 * temporary negative id; when the server creates them, later queued
 * changes that point at that id are rewritten to the real one.
 */
import { AppState } from "react-native";
import NetInfo from "@react-native-community/netinfo";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { customAsyncStorage } from "./storage";
import { api } from "./api";

type Method = "post" | "patch" | "put" | "delete";

export interface QueuedOp {
  id: string;
  method: Method;
  url: string;
  body?: unknown;
  /** Set on creates made offline: the temporary id the app is using. */
  tempId?: number;
  /** Which store owns it (so it can swap the temp id for the real one). */
  entity?: string;
  createdAt: number;
}

interface SyncState {
  online: boolean;
  syncing: boolean;
  queue: QueuedOp[];
  idMap: Record<string, number>;
  lastSyncedAt: number | null;
}

export const useSyncStore = create<SyncState>()(
  persist(
    (): SyncState => ({
      online: true,
      syncing: false,
      queue: [],
      idMap: {},
      lastSyncedAt: null,
    }),
    {
      name: "trymonk_offline_queue",
      storage: createJSONStorage(() => customAsyncStorage),
      partialize: (s) => ({
        queue: s.queue,
        idMap: s.idMap,
        lastSyncedAt: s.lastSyncedAt,
      }),
    },
  ),
);

let tempSeq = 0;
/** A unique negative id for something made offline. */
export function tempId(): number {
  tempSeq = (tempSeq + 1) % 1000;
  return -(Date.now() * 1000 + tempSeq);
}

export const isNetworkError = (err: unknown) => {
  const e = err as { response?: unknown; code?: string; message?: string };
  return (
    !e?.response &&
    (e?.code === "ERR_NETWORK" ||
      e?.code === "ECONNABORTED" ||
      /Network|timeout/i.test(e?.message || ""))
  );
};

// ── Store hooks ──────────────────────────────────────────────────────────────

type CreatedHandler = (tempId: number, data: any) => void;
const createdHandlers = new Map<string, CreatedHandler>();
const afterSync = new Set<() => void>();

/** A store tells us how to swap a temp item for the server's copy. */
export function onCreated(entity: string, fn: CreatedHandler) {
  createdHandlers.set(entity, fn);
}
/** Runs after the queue is fully sent (stores reload fresh data). */
export function onSynced(fn: () => void) {
  afterSync.add(fn);
  return () => afterSync.delete(fn);
}

// ── Sending ──────────────────────────────────────────────────────────────────

const mapIds = (value: unknown, idMap: Record<string, number>): unknown => {
  if (typeof value === "number" && value < 0)
    return idMap[String(value)] ?? value;
  if (Array.isArray(value)) return value.map((v) => mapIds(v, idMap));
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, mapIds(v, idMap)]),
    );
  return value;
};
const mapUrl = (url: string, idMap: Record<string, number>) =>
  url.replace(/\/(-\d+)(?=\/|$|\?)/g, (m, id) =>
    idMap[id] ? `/${idMap[id]}` : m,
  );
const hasTempRef = (op: QueuedOp, id: number) =>
  op.tempId === id ||
  op.url.includes(`/${id}`) ||
  JSON.stringify(op.body ?? null).includes(String(id));

function enqueue(op: Omit<QueuedOp, "id" | "createdAt">) {
  const s = useSyncStore.getState();
  // Deleting something that was never sent: drop it and its queued changes.
  const tempMatch =
    op.method === "delete" ? op.url.match(/\/(-\d+)(?=\/|$)/) : null;
  if (tempMatch && !s.idMap[tempMatch[1]]) {
    const id = Number(tempMatch[1]);
    useSyncStore.setState({ queue: s.queue.filter((q) => !hasTempRef(q, id)) });
    return;
  }
  useSyncStore.setState({
    queue: [
      ...s.queue,
      {
        ...op,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
      },
    ],
  });
}

export interface MutateResult<T> {
  data?: T;
  /** True when saved on the phone, to send later. */
  queued: boolean;
}

/**
 * Send a change to the server, or queue it when offline.
 * Server errors (4xx/5xx) are thrown as usual so the screen can show them.
 */
export async function mutate<T = any>(
  method: Method,
  url: string,
  body?: unknown,
  opts: { entity?: string; tempId?: number } = {},
): Promise<MutateResult<T>> {
  const s = useSyncStore.getState();
  const refersToUnsent = /\/-\d+(\/|$)/.test(mapUrl(url, s.idMap));
  // Keep order: if older changes are waiting, this one waits behind them.
  if (!s.online || s.queue.length > 0 || refersToUnsent) {
    enqueue({ method, url, body, ...opts });
    if (s.online) syncNow();
    return { queued: true };
  }
  try {
    const res = await api.request({
      method,
      url: mapUrl(url, s.idMap),
      data: mapIds(body, s.idMap),
    });
    return { data: res.data?.data as T, queued: false };
  } catch (err) {
    if (isNetworkError(err)) {
      useSyncStore.setState({ online: false });
      enqueue({ method, url, body, ...opts });
      return { queued: true };
    }
    throw err;
  }
}

let syncing: Promise<void> | null = null;

/** Sends queued changes in order. Safe to call any time. */
export function syncNow(): Promise<void> {
  if (syncing) return syncing;
  syncing = (async () => {
    let sentAny = false;
    useSyncStore.setState({ syncing: true });
    try {
      while (useSyncStore.getState().queue.length) {
        const { queue, idMap } = useSyncStore.getState();
        const op = queue[0];
        try {
          const res = await api.request({
            method: op.method,
            url: mapUrl(op.url, idMap),
            data: mapIds(op.body, idMap),
          });
          const data = res.data?.data;
          if (op.tempId && data && typeof data.id === "number") {
            useSyncStore.setState({
              idMap: {
                ...useSyncStore.getState().idMap,
                [String(op.tempId)]: data.id,
              },
            });
            if (op.entity) createdHandlers.get(op.entity)?.(op.tempId, data);
          }
          sentAny = true;
        } catch (err) {
          if (isNetworkError(err)) {
            useSyncStore.setState({ online: false });
            return; // try again when back online
          }
          // The server refused it (e.g. deleted elsewhere): skip it and anything built on it.
          const rest = useSyncStore.getState().queue.slice(1);
          useSyncStore.setState({
            queue: op.tempId
              ? rest.filter((q) => !hasTempRef(q, op.tempId!))
              : rest,
          });
          continue;
        }
        useSyncStore.setState({
          queue: useSyncStore.getState().queue.slice(1),
        });
      }
      useSyncStore.setState({ online: true, lastSyncedAt: Date.now() });
      // Old temp ids are no longer needed once everything is sent.
      useSyncStore.setState({ idMap: {} });
      if (sentAny) afterSync.forEach((fn) => fn());
    } finally {
      useSyncStore.setState({ syncing: false });
      syncing = null;
    }
  })();
  return syncing;
}

let started = false;
/** Watch the connection; send the queue whenever we're back online. */
export function startOfflineSync() {
  if (started) return;
  started = true;
  NetInfo.addEventListener((state) => {
    const online = !!state.isConnected && state.isInternetReachable !== false;
    const was = useSyncStore.getState().online;
    useSyncStore.setState({ online });
    if (online && (!was || useSyncStore.getState().queue.length)) syncNow();
  });
  AppState.addEventListener("change", (s) => {
    if (s === "active" && useSyncStore.getState().queue.length) syncNow();
  });
  setInterval(() => {
    const st = useSyncStore.getState();
    if (st.queue.length && !st.syncing) syncNow();
  }, 20_000);
  if (useSyncStore.getState().queue.length) syncNow();
}
