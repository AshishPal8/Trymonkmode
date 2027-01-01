"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { AppProvider, useApp } from "@/lib/store";
import { LOGGED_OUT_FLAG } from "@/stores/userStore";
import { ACCENT_STORAGE_KEY, DEFAULT_ACCENT, applyAccent } from "@/lib/themes";
import { useFocusStore } from "@/stores/focusStore";
import { DesktopSidebar } from "@/components/navigation/DesktopSidebar";
import { TopHeader } from "@/components/navigation/TopHeader";
import { MobileTabBar } from "@/components/navigation/MobileTabBar";
import { GlobalSearch } from "@/components/search/GlobalSearch";
import { QuickAddModal } from "@/components/common/QuickAddModal";
import { UserProfileModal } from "@/components/profile/UserProfileModal";

// Modules
import { DashboardView } from "@/modules/dashboard/DashboardView";
import { TasksView } from "@/modules/tasks/TasksView";
import { CalendarView } from "@/modules/calendar/CalendarView";
import { EisenhowerView } from "@/modules/eisenhower/EisenhowerView";
import { GoalsView } from "@/modules/goals/GoalsView";
import { PomodoroView } from "@/modules/pomodoro/PomodoroView";
import { HabitsView } from "@/modules/habits/HabitsView";
import { JournalView } from "@/modules/journal/JournalView";
import { NotesView } from "@/modules/notes/NotesView";
import { BookmarksView } from "@/modules/bookmarks/BookmarksView";
import { FinanceView } from "@/modules/finance/FinanceView";
import { AnalyticsView } from "@/modules/analytics/AnalyticsView";
import { LeaderboardView } from "@/modules/leaderboard/LeaderboardView";
import { ChallengesView } from "@/modules/challenges/ChallengesView";
import { GroupsView } from "@/modules/groups/GroupsView";
import { InviteJoinPrompt } from "@/modules/leaderboard/components/InviteJoinPrompt";
import { AchievementUnlockWatcher } from "@/modules/achievements/AchievementUnlockWatcher";
import { AdminView } from "@/modules/admin/AdminView";

import { requestAndRegisterFCMToken } from "@/lib/firebase";
import { notificationsApi } from "@/lib/api";
import { INBOX_REFRESH_EVENT } from "@/components/navigation/NotificationBell";
import type { ActiveModuleId } from "@/lib/types";
import { soundFX } from "@/lib/utils";
import { useMobileViewport } from "@/hooks/useMobileViewport";
import { toast } from "@/components/ui/toast";
import { Bell, X as CloseIcon } from "lucide-react";
import { UpgradeModal } from "@/components/billing/UpgradeModal";
import { DailyPlannerModal } from "@/components/ai/DailyPlannerModal";
import { useBillingStore } from "@/stores/billingStore";

// "Maybe later" on the push banner hides it for a week.
const PUSH_SNOOZE_KEY = "trymonk_push_snoozed_until";
const PUSH_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

function isPushSnoozed() {
  try {
    return Number(localStorage.getItem(PUSH_SNOOZE_KEY) || 0) > Date.now();
  } catch {
    return false;
  }
}

const NOTIFICATION_MODULES = new Set<string>(["tasks", "calendar", "habits", "leaderboard", "challenges", "groups", "pomodoro"]);

function MainAppShell() {
  const {
    isAuthenticated,
    isCheckingAuth,
    activeModule,
    setActiveModule,
    loadModuleData,
    user,
  } = useApp();

  useMobileViewport();

  // Paint the app in the user's accent colour (Pro); the public pages stay blue.
  const accent = user.accent ?? DEFAULT_ACCENT;
  React.useEffect(() => {
    applyAccent(accent);
    try {
      localStorage.setItem(ACCENT_STORAGE_KEY, accent);
    } catch {}
    return () => applyAccent(null);
  }, [accent]);

  // Break lengths saved on the server (so they follow the user across devices).
  const pomodoro = user.pomodoro;
  React.useEffect(() => {
    if (pomodoro) useFocusStore.getState().setBreakSettings({ shortBreak: pomodoro.shortBreak, longBreak: pomodoro.longBreak, longBreakEvery: pomodoro.longBreakEvery });
  }, [pomodoro]);

  // Done / Snooze tapped on a notification.
  const runNotificationAction = React.useCallback(
    async (action: string, kind: string, refId: number) => {
      if ((action !== "done" && action !== "snooze") || (kind !== "task" && kind !== "habit") || !refId) {
        return;
      }
      try {
        const res = await notificationsApi.action({ action, kind, refId });
        toast.success(res?.data?.message || "Done.");
        if (action === "done") {
          loadModuleData(kind === "task" ? "tasks" : "habits", true);
        }
      } catch {
        toast.error("Couldn't update that. Please try again in the app.");
      }
    },
    [loadModuleData],
  );
  const [showNotificationBanner, setShowNotificationBanner] =
    React.useState(false);

  React.useEffect(() => {
    if (!isAuthenticated) return;

    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "default" &&
      user.notificationsEnabled !== false &&
      !isPushSnoozed()
    ) {
      setShowNotificationBanner(true);
    }
  }, [isAuthenticated, user.notificationsEnabled]);

  const snoozeNotificationBanner = () => {
    try {
      localStorage.setItem(PUSH_SNOOZE_KEY, String(Date.now() + PUSH_SNOOZE_MS));
    } catch {}
    setShowNotificationBanner(false);
  };

  const handleEnableNotifications = async () => {
    try {
      const token = await requestAndRegisterFCMToken();
      if (token) {
        toast.success("Push notifications enabled & registered!");
      }
    } catch {
      toast.error("Could not register notifications.");
    } finally {
      // Once allowed the banner never comes back; if they closed the browser's prompt, wait a week.
      snoozeNotificationBanner();
    }
  };

  // Open the module from a notification link (/app?module=tasks), then clean the URL.
  React.useEffect(() => {
    if (!isAuthenticated || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const moduleId = params.get("module");
    const notifAction = params.get("notifAction");
    // From the pricing page: /app?upgrade=1
    if (params.get("upgrade") === "1") {
      useBillingStore.getState().openUpgrade();
      params.delete("upgrade");
      const rest = params.toString();
      window.history.replaceState(null, "", window.location.pathname + (rest ? `?${rest}` : ""));
    }
    if (!moduleId && !notifAction) return;

    if (moduleId && NOTIFICATION_MODULES.has(moduleId)) {
      setActiveModule(moduleId as ActiveModuleId);
    }
    if (notifAction) {
      runNotificationAction(notifAction, params.get("kind") || "", Number(params.get("refId")));
    }
    for (const key of ["module", "notifAction", "kind", "refId"]) params.delete(key);
    const query = params.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? `?${query}` : ""));
  }, [isAuthenticated, setActiveModule, runNotificationAction]);

  // Messages from the service worker: a push that arrived while the app was
  // on screen (show a toast, no OS notification) or a notification click.
  React.useEffect(() => {
    if (!isAuthenticated || typeof window === "undefined" || !("serviceWorker" in navigator)) {
      return;
    }

    const onMessage = (event: MessageEvent) => {
      const msg = event.data;
      if (!msg || typeof msg !== "object") return;

      if (msg.type === "monk-open-module" && NOTIFICATION_MODULES.has(msg.moduleId)) {
        setActiveModule(msg.moduleId as ActiveModuleId);
        return;
      }

      if (msg.type === "monk-action") {
        runNotificationAction(msg.action, msg.kind, Number(msg.refId));
        return;
      }

      if (msg.type === "monk-push") {
        window.dispatchEvent(new Event(INBOX_REFRESH_EVENT));
        if (user.notificationsEnabled === false) return;
        if (user.soundEffects !== false) soundFX.playCheckSound();
        toast.info(`${msg.title} — ${msg.body}`);
      }
    };

    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [isAuthenticated, user.notificationsEnabled, user.soundEffects, setActiveModule, runNotificationAction]);

  // Signed out: back to the home page (with the login open, unless they just logged out).
  const router = useRouter();
  React.useEffect(() => {
    if (isCheckingAuth || isAuthenticated) return;
    const justLoggedOut = sessionStorage.getItem(LOGGED_OUT_FLAG);
    sessionStorage.removeItem(LOGGED_OUT_FLAG);
    router.replace(justLoggedOut ? "/" : "/?login=1");
  }, [isCheckingAuth, isAuthenticated, router]);

  if (isCheckingAuth || !isAuthenticated) {
    return (
      <div className="h-screen w-screen flex flex-col items-center justify-center bg-[var(--background)] select-none">
        <div className="flex flex-col items-center gap-3 animate-in fade-in-50 duration-300">
          <div className="w-9 h-9 border-2 border-primary/20 border-t-primary rounded-full animate-spin" />
          <span className="text-xs font-bold text-slate-500 dark:text-zinc-400 tracking-wide animate-pulse">
            Loading Monk Mode...
          </span>
        </div>
      </div>
    );
  }

  const renderActiveModule = () => {
    switch (activeModule) {
      case "dashboard":
        return <DashboardView />;
      case "tasks":
        return <TasksView />;
      case "calendar":
        return <CalendarView />;
      case "matrix":
        return <EisenhowerView />;
      case "goals":
        return <GoalsView />;
      case "pomodoro":
      case "stopwatch":
        return <PomodoroView />;
      case "habits":
        return <HabitsView />;
      case "journal":
        return <JournalView />;
      case "notes":
        return <NotesView />;
      case "bookmarks":
        return <BookmarksView />;
      case "finance":
        return <FinanceView />;
      case "analytics":
        return <AnalyticsView />;
      case "leaderboard":
        return <LeaderboardView />;
      case "challenges":
        return <ChallengesView />;
      case "groups":
        return <GroupsView />;
      case "admin":
        return <AdminView />;
      default:
        return <DashboardView />;
    }
  };

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[var(--background)] text-[var(--foreground)] transition-colors">
      {/* 1. Desktop Sidebar with 3-Dot Menus & Top Favorites */}
      <DesktopSidebar />
      <InviteJoinPrompt />
      <AchievementUnlockWatcher />

      {/* 2. Main Content Area */}
      <div className="flex flex-col flex-1 h-full min-w-0 overflow-y-auto">
        {/* Thin top bar on phones and tablets (the sidebar holds these on desktop) */}
        <TopHeader />

        {/* System Push Notification Permission Request Banner */}
        {showNotificationBanner && (
          <div className="mx-4 sm:mx-6 lg:mx-8 mt-4 p-3 rounded-2xl bg-gradient-to-r from-primary/10 via-primary/5 to-transparent border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-2 duration-300">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-primary text-white shadow-xs">
                <Bell className="w-4 h-4" />
              </div>
              <div>
                <p className="text-xs font-bold text-foreground">
                  Enable Push Notifications
                </p>
                <p className="text-[11px] text-muted-foreground">
                  Get real-time reminders for your scheduled tasks, daily
                  habits, and focus sessions.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 self-end sm:self-auto shrink-0">
              <button
                type="button"
                onClick={snoozeNotificationBanner}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold text-muted-foreground hover:text-foreground transition cursor-pointer"
              >
                Maybe Later
              </button>
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary-hover text-white text-xs font-bold shadow-xs transition cursor-pointer flex items-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>Allow Notifications</span>
              </button>
            </div>
          </div>
        )}

        {/* Dynamic Module Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 min-h-0">
          {renderActiveModule()}
        </main>
      </div>

      {/* 3. Mobile Bottom Floating Tab Bar */}
      <MobileTabBar />

      {/* 4. Global Quick Add Modal */}
      <QuickAddModal />

      {/* 5. User Profile & Preferences Settings Modal */}
      <UserProfileModal />

      {/* Upgrade to Pro (Razorpay checkout) */}
      <UpgradeModal />
      <DailyPlannerModal />
      <GlobalSearch />
    </div>
  );
}

/** The signed-in app. Modules switch in place (no page loads). */
export default function AppPage() {
  return (
    <AppProvider>
      <MainAppShell />
    </AppProvider>
  );
}
