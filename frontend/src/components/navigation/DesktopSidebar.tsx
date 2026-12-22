"use client";

import React, { useState, useEffect, useMemo } from "react";
import { useApp } from "@/lib/store";
import { ActiveModuleId } from "@/lib/types";
import { AuraLogo } from "../brand/AuraLogo";
import {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Grid,
  Target,
  Clock,
  Zap,
  BookOpen,
  Smile,
  Bookmark,
  DollarSign,
  FileText,
  PanelLeftClose,
  PanelLeftOpen,
  Flame,
  Star,
  ShieldAlert,
  Shield,
  ShieldCheck,
  Trophy,
  Swords,
  UsersRound,
  Search,
  Plus,
  Crown,
} from "lucide-react";
import { UserAvatar } from "../ui/UserAvatar";
import { NotificationBell } from "./NotificationBell";
import { UserMenu } from "./UserMenu";
import { useSearchStore } from "../search/searchStore";
import { useBillingStore } from "@/stores/billingStore";
import { Hint } from "@/components/ui/hint";

const ICON_MAP: Record<string, React.ElementType> = {
  LayoutDashboard,
  CheckSquare,
  Calendar,
  Grid,
  Target,
  Clock,
  Zap,
  BookOpen,
  Smile,
  Bookmark,
  DollarSign,
  FileText,
  ShieldAlert,
  Shield,
  ShieldCheck,
  Trophy,
  Swords,
  UsersRound,
};

export function DesktopSidebar() {
  const {
    pages,
    activeModule,
    setActiveModule,
    tasks,
    user,
    toggleFavorite,
    openQuickAdd,
  } = useApp();
  const openSearch = useSearchStore((s) => s.setOpen);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  const [isCollapsed, setIsCollapsed] = useState(false);

  // Load persistence for sidebar collapsed state
  useEffect(() => {
    try {
      const saved =
        localStorage.getItem("trymonk_sidebar_collapsed") ||
        localStorage.getItem("aura_sidebar_collapsed");
      if (saved !== null) {
        setIsCollapsed(saved === "true");
      }
    } catch (e) {}
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem("trymonk_sidebar_collapsed", String(next));
      } catch (e) {}
      return next;
    });
  };

  const pendingTasksCount = tasks.filter((t) => !t.completed).length;
  const userFavorites = user.favorites || [];

  const groupedHubs = useMemo(() => {
    const hubOrder = [
      "Productivity",
      "Focus",
      "Mind & Wellness",
      "Growth & Finance",
      "Community",
    ];
    const map = new Map<string, typeof pages>();

    hubOrder.forEach((h) => map.set(h, []));

    pages.forEach((p) => {
      const hubName = p.hub || "Productivity";
      if (!map.has(hubName)) {
        map.set(hubName, []);
      }
      map.get(hubName)!.push(p);
    });

    return Array.from(map.entries())
      .filter(([_, items]) => items.length > 0)
      .map(([name, items]) => ({
        name,
        items: items.sort((a, b) => a.orderIndex - b.orderIndex),
      }));
  }, [pages]);

  return (
    <aside
      className={`hidden lg:flex flex-col shrink-0 h-screen sticky top-0 bg-sidebar text-sidebar-foreground border-r border-border overflow-hidden transition-all duration-300 ease-in-out z-30 ${
        isCollapsed ? "w-[72px] px-2 py-4" : "w-64 px-3.5 py-5"
      }`}
    >
      {/* Brand Header with Unified Top Toggle */}
      {/* Top (stays put): logo, search, quick add */}
      <div
        className={`shrink-0 flex items-center mb-5 ${isCollapsed ? "justify-center" : "justify-between px-2"}`}
      >
        {!isCollapsed ? (
          <>
            <AuraLogo size="sm" subtitle="trymonkmode.in" />

            {/* Collapse Button */}
            <Hint label="Collapse sidebar" side="right">
              <button
                onClick={toggleCollapse}
                aria-label="Collapse sidebar"
                className="p-1.5 rounded-xl hover:bg-sidebar-accent text-muted-foreground hover:text-sidebar-foreground transition cursor-pointer"
              >
                <PanelLeftClose className="w-5 h-5" />
              </button>
            </Hint>
          </>
        ) : (
          /* Collapsed: the logo turns into an "open" button on hover.
             Both faces sit in the same fixed box, so nothing around it moves. */
          <Hint label="Expand sidebar" side="right">
          <button
            onClick={toggleCollapse}
            aria-label="Expand sidebar"
            className="group relative w-11 h-11 flex items-center justify-center rounded-2xl hover:bg-sidebar-accent transition-colors cursor-pointer"
          >
            <span className="absolute inset-0 flex items-center justify-center transition-opacity duration-150 group-hover:opacity-0">
              <AuraLogo size="sm" showText={false} />
            </span>
            <span className="absolute inset-0 flex items-center justify-center opacity-0 transition-opacity duration-150 group-hover:opacity-100 text-foreground">
              <PanelLeftOpen className="w-6 h-6" />
            </span>
          </button>
          </Hint>
        )}
      </div>

      {/* Search and Quick add (used to live in the top header) */}
      <div className="shrink-0 space-y-1.5 mb-4">
        <Hint label="Search (⌘K)" side="right" disabled={!isCollapsed}>
        <button
          type="button"
          onClick={() => openSearch(true)}
          aria-label={isCollapsed ? "Search" : undefined}
          className={`w-full flex items-center gap-2.5 rounded-xl border border-border bg-muted/40 text-xs text-muted-foreground hover:text-foreground transition cursor-pointer ${
            isCollapsed ? "justify-center p-2.5" : "px-3 py-2"
          }`}
        >
          <Search className="w-4 h-4 shrink-0" />
          {!isCollapsed && (
            <>
              <span className="flex-1 text-left">Search</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-muted border border-border/80">⌘K</span>
            </>
          )}
        </button>
        </Hint>
        <Hint label="Quick add" side="right" disabled={!isCollapsed}>
        <button
          type="button"
          onClick={openQuickAdd}
          aria-label={isCollapsed ? "Quick add" : undefined}
          className={`w-full flex items-center gap-2.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90 shadow-sm transition cursor-pointer ${
            isCollapsed ? "justify-center p-2.5" : "px-3 py-2"
          }`}
        >
          <Plus className="w-4 h-4 shrink-0" />
          {!isCollapsed && <span>Quick add</span>}
        </button>
        </Hint>
      </div>

      {/* Pages: the only part that scrolls */}
      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-4 pb-2">
        {userFavorites.length > 0 && (
          <div className="space-y-1 pb-3 mb-2 border-b border-border/70">
            {!isCollapsed ? (
              <div className="px-3 mb-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Star className="w-3 h-3 text-primary" />
                <span>Favorites</span>
              </div>
            ) : (
              <div className="w-full flex justify-center py-1">
                <Star className="w-3 h-3 text-primary" />
              </div>
            )}

            <div className="space-y-1">
              {userFavorites.map((favKey) => {
                const pageItem = pages.find((p) => p.key === favKey);
                if (!pageItem) return null;

                const Icon = ICON_MAP[pageItem.icon] || LayoutDashboard;
                const isActive = activeModule === pageItem.key;
                const badge =
                  pageItem.key === "tasks" && pendingTasksCount > 0
                    ? String(pendingTasksCount)
                    : undefined;

                return (
                  <div
                    key={`fav-${pageItem.key}`}
                    className="relative group/fav"
                  >
                    <Hint label={pageItem.name} side="right" disabled={!isCollapsed}>
                    <button
                      onClick={() => setActiveModule(pageItem.key)}
                      aria-label={isCollapsed ? pageItem.name : undefined}
                      className={`w-full flex items-center rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        isCollapsed
                          ? "justify-center p-2.5"
                          : "justify-between px-3 py-2.5"
                      } ${
                        isActive
                          ? "bg-primary text-white shadow-md shadow-blue-500/25 font-bold"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-primary"}`}
                        />
                        {!isCollapsed && (
                          <span
                            className={`truncate ${isActive ? "text-white" : "text-sidebar-foreground font-semibold"}`}
                          >
                            {pageItem.name}
                          </span>
                        )}
                      </div>

                      {!isCollapsed && badge && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 mr-4 group-hover/fav:mr-6 transition-all ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-muted text-foreground"
                          }`}
                        >
                          {badge}
                        </span>
                      )}

                      {/* Collapsed Dot Badge Indicator */}
                      {isCollapsed && badge && !isActive && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary" />
                      )}
                    </button>
                    </Hint>

                    {/* Star: one click takes it out of favorites */}
                    {!isCollapsed && (
                      <div className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover/fav:opacity-100 focus-within:opacity-100 transition">
                        <Hint label={true ? "Remove from favorites" : "Add to favorites"} side="right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(pageItem.key);
                            }}
                            aria-label={true ? "Remove from favorites" : "Add to favorites"}
                            aria-pressed={true}
                            className={`p-1 rounded-lg transition cursor-pointer active:scale-90 ${
                              isActive ? "text-white hover:bg-white/20" : "text-muted-foreground hover:text-amber-500 hover:bg-muted"
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${true ? (isActive ? "fill-white" : "fill-amber-400 text-amber-400") : ""}`} />
                          </button>
                        </Hint>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {groupedHubs.map((hub, idx) => (
          <div key={idx} className="space-y-1">
            {!isCollapsed ? (
              <div className="px-3 mb-1 text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                {hub.name}
              </div>
            ) : (
              <div className="w-full flex justify-center py-1">
                <div className="w-4 h-0.5 bg-border rounded-full" />
              </div>
            )}

            <div className="space-y-1">
              {hub.items.map((item) => {
                const Icon = ICON_MAP[item.icon] || LayoutDashboard;
                const isActive = activeModule === item.key;
                const isFavorited = userFavorites.includes(item.key);
                const badge =
                  item.key === "tasks" && pendingTasksCount > 0
                    ? String(pendingTasksCount)
                    : undefined;

                return (
                  <div key={item.key} className="relative group">
                    <Hint label={`${item.name}${badge ? ` (${badge})` : ""}`} side="right" disabled={!isCollapsed}>
                    <button
                      onClick={() => setActiveModule(item.key)}
                      aria-label={isCollapsed ? item.name : undefined}
                      className={`w-full flex items-center rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                        isCollapsed
                          ? "justify-center p-2.5"
                          : "justify-between px-3 py-2.5"
                      } ${
                        isActive
                          ? "bg-primary text-white shadow-md shadow-blue-500/25 font-bold"
                          : "text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${isActive ? "text-white" : "text-muted-foreground group-hover:text-sidebar-foreground"}`}
                        />
                        {!isCollapsed && (
                          <span
                            className={`truncate ${isActive ? "text-white" : "text-sidebar-foreground"}`}
                          >
                            {item.name}
                          </span>
                        )}
                      </div>

                      {!isCollapsed && badge && (
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 mr-4 group-hover:mr-6 transition-all ${
                            isActive
                              ? "bg-white/20 text-white"
                              : "bg-muted text-foreground"
                          }`}
                        >
                          {badge}
                        </span>
                      )}

                      {/* Collapsed Dot Badge Indicator */}
                      {isCollapsed && badge && !isActive && (
                        <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-primary" />
                      )}
                    </button>
                    </Hint>

                    {/* Star: one click pins the page to Favorites at the top */}
                    {!isCollapsed && (
                      <div className="absolute right-1.5 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition">
                        <Hint label={isFavorited ? "Remove from favorites" : "Add to favorites"} side="right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleFavorite(item.key);
                            }}
                            aria-label={isFavorited ? "Remove from favorites" : "Add to favorites"}
                            aria-pressed={isFavorited}
                            className={`p-1 rounded-lg transition cursor-pointer active:scale-90 ${
                              isActive ? "text-white hover:bg-white/20" : "text-muted-foreground hover:text-amber-500 hover:bg-muted"
                            }`}
                          >
                            <Star className={`w-3.5 h-3.5 ${isFavorited ? (isActive ? "fill-white" : "fill-amber-400 text-amber-400") : ""}`} />
                          </button>
                        </Hint>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom: notifications, upgrade and the profile menu */}
      <div className="shrink-0 mt-2 pt-3 border-t border-border/70 space-y-1">
        <NotificationBell variant="row" collapsed={isCollapsed} />
        {user.planTier === "free" && (
          <Hint label="Upgrade to Pro" side="right" disabled={!isCollapsed}>
          <button
            type="button"
            onClick={() => openUpgrade()}
            aria-label={isCollapsed ? "Upgrade to Pro" : undefined}
            className={`w-full flex items-center gap-2.5 rounded-xl text-xs font-semibold text-sidebar-foreground hover:bg-sidebar-accent transition cursor-pointer ${
              isCollapsed ? "justify-center p-2.5" : "px-3 py-2"
            }`}
          >
            <Crown className="w-4 h-4 text-primary shrink-0" />
            {!isCollapsed && <span>Upgrade to Pro</span>}
          </button>
          </Hint>
        )}
        <UserMenu side="right" align="end" hint={isCollapsed ? user.name || "Profile" : undefined}>
          <button
            type="button"
            aria-label={isCollapsed ? user.name || "Profile" : undefined}
            className={`w-full flex items-center gap-2.5 rounded-xl hover:bg-sidebar-accent transition cursor-pointer text-left ${
              isCollapsed ? "justify-center p-1.5" : "p-2"
            }`}
          >
            <UserAvatar name={user.name || "Member"} avatarUrl={user.avatar} size="sm" frame={user.avatarFrame} />
            {!isCollapsed && (
              <span className="min-w-0 flex-1">
                <span className="block text-xs font-bold text-card-foreground truncate">{user.name || "Member"}</span>
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Flame className="w-3 h-3 text-primary" /> {user.streak || 0}d streak · Lvl {user.level || 1}
                </span>
              </span>
            )}
          </button>
        </UserMenu>
      </div>
    </aside>
  );
}
