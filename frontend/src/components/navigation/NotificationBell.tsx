"use client";

import React from "react";
import { Bell, CheckCheck, Inbox } from "lucide-react";
import { formatDistanceToNowStrict } from "date-fns";
import { useApp } from "@/lib/store";
import { notificationsApi, type InboxItem } from "@/lib/api";
import type { ActiveModuleId } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { Hint } from "@/components/ui/hint";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const OPENABLE_MODULES = new Set(["tasks", "calendar", "habits", "dashboard", "goals", "journal", "pomodoro", "leaderboard", "challenges", "groups"]);
// Refresh the badge when the tab regains focus, at most this often.
const FOCUS_REFRESH_MS = 60 * 1000;

/** Fired by the page when a push arrives while the app is open. */
export const INBOX_REFRESH_EVENT = "monk-inbox-refresh";

function timeAgo(iso: string) {
  try {
    return formatDistanceToNowStrict(new Date(iso), { addSuffix: true });
  } catch {
    return "";
  }
}

/**
 * The notifications inbox. `variant="row"` is the sidebar version: a full-width
 * row ("Notifications" + count) that opens the inbox to the right.
 */
export function NotificationBell({ variant = "icon", collapsed = false }: { variant?: "icon" | "row"; collapsed?: boolean } = {}) {
  const { setActiveModule } = useApp();
  const [items, setItems] = React.useState<InboxItem[]>([]);
  const [unread, setUnread] = React.useState(0);
  const [hasMore, setHasMore] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(false);
  const lastFetchRef = React.useRef(0);

  const initialLoadAt = React.useRef(0);
  const load = React.useCallback(async (before?: number) => {
    setIsLoading(true);
    try {
      const res = await notificationsApi.getInbox({ limit: 20, before });
      const data = res?.data?.data;
      if (!data) return;
      setItems((prev) => (before ? [...prev, ...data.items] : data.items));
      setHasMore(Boolean(data.hasMore));
      setUnread(data.unreadCount ?? 0);
      lastFetchRef.current = Date.now();
    } catch {
      // Inbox is non-critical; keep whatever we had.
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    // Initial load (skipped if one just started: React may run effects twice in development).
    if (Date.now() - initialLoadAt.current > 3000) {
      initialLoadAt.current = Date.now();
      load();
    }

    const onRefresh = () => load();
    const onFocus = () => {
      if (Date.now() - lastFetchRef.current > FOCUS_REFRESH_MS) load();
    };
    window.addEventListener(INBOX_REFRESH_EVENT, onRefresh);
    window.addEventListener("focus", onFocus);
    return () => {
      window.removeEventListener(INBOX_REFRESH_EVENT, onRefresh);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  const markAllRead = async () => {
    if (unread === 0) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (i.readAt ? i : { ...i, readAt: now })));
    setUnread(0);
    notificationsApi.markRead().catch(() => {});
  };

  const openItem = (item: InboxItem) => {
    if (!item.readAt) {
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, readAt: new Date().toISOString() } : i)),
      );
      setUnread((n) => Math.max(0, n - 1));
      notificationsApi.markRead([item.id]).catch(() => {});
    }
    const moduleId = item.data?.moduleId;
    if (moduleId && OPENABLE_MODULES.has(moduleId)) {
      setActiveModule(moduleId as ActiveModuleId);
    }
  };

  return (
    <DropdownMenu>
      <Hint label="Notifications" side="right" disabled={!(variant === "row" && collapsed)}>
      <DropdownMenuTrigger asChild>
        {variant === "row" ? (
          <button
            type="button"
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            className={`relative w-full flex items-center gap-2.5 rounded-xl text-xs font-semibold text-sidebar-foreground hover:bg-sidebar-accent transition cursor-pointer ${
              collapsed ? "justify-center p-2.5" : "px-3 py-2"
            }`}
          >
            <Bell className="w-4 h-4 text-muted-foreground shrink-0" />
            {!collapsed && <span className="flex-1 text-left">Notifications</span>}
            {unread > 0 &&
              (collapsed ? (
                <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500" />
              ) : (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-rose-500 text-white text-[10px] font-bold leading-5 text-center">
                  {unread > 9 ? "9+" : unread}
                </span>
              ))}
          </button>
        ) : (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
            className="relative text-muted-foreground hover:bg-muted rounded-xl cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unread > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full bg-rose-500 text-white text-[9px] font-bold leading-4 text-center">
                {unread > 9 ? "9+" : unread}
              </span>
            )}
          </Button>
        )}
      </DropdownMenuTrigger>
      </Hint>

      <DropdownMenuContent
        align="end"
        side={variant === "row" ? "right" : "bottom"}
        className="w-80 max-w-[calc(100vw-2rem)] p-0 text-xs border border-border shadow-2xl bg-card/95 backdrop-blur-xl"
      >
        <div className="flex items-center justify-between px-3.5 py-3 border-b border-border/60">
          <span className="font-bold text-foreground text-sm">Notifications</span>
          <button
            type="button"
            onClick={markAllRead}
            disabled={unread === 0}
            className="flex items-center gap-1 text-[11px] font-semibold text-primary disabled:text-muted-foreground disabled:cursor-default cursor-pointer"
          >
            <CheckCheck className="w-3.5 h-3.5" />
            Mark all read
          </button>
        </div>

        <div className="max-h-96 overflow-y-auto">
          {items.length === 0 && !isLoading && (
            <div className="flex flex-col items-center gap-2 py-10 text-muted-foreground">
              <Inbox className="w-6 h-6" />
              <p className="text-xs font-semibold">You&apos;re all caught up</p>
              <p className="text-[11px]">Reminders and updates will show up here.</p>
            </div>
          )}

          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => openItem(item)}
              className={`w-full text-left flex gap-2.5 px-3.5 py-3 border-b border-border/40 last:border-b-0 hover:bg-muted/60 transition cursor-pointer ${
                item.readAt ? "" : "bg-primary/5"
              }`}
            >
              <span
                className={`mt-1.5 w-1.5 h-1.5 rounded-full shrink-0 ${
                  item.readAt ? "bg-transparent" : "bg-primary"
                }`}
              />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-foreground leading-snug">
                  {item.title}
                </span>
                <span className="block text-[11px] text-muted-foreground leading-snug mt-0.5 line-clamp-2">
                  {item.body}
                </span>
                <span className="block text-[10px] text-muted-foreground/80 mt-1">
                  {timeAgo(item.createdAt)}
                </span>
              </span>
            </button>
          ))}

          {hasMore && (
            <button
              type="button"
              disabled={isLoading}
              onClick={() => load(items[items.length - 1]?.id)}
              className="w-full py-2.5 text-[11px] font-semibold text-primary hover:bg-muted/60 cursor-pointer disabled:opacity-60"
            >
              {isLoading ? "Loading…" : "Show older"}
            </button>
          )}
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
