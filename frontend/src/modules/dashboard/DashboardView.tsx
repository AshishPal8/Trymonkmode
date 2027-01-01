"use client";

import React, { useEffect, useState } from "react";
import { useApp } from "@/lib/store";
import { formatDatePretty, getTodayDateString, isDoneToday, triggerCelebrationConfetti } from "@/lib/utils";
import { ModuleContainer } from "@/components/layout/ModuleContainer";
import { Sparkles } from "lucide-react";

import { AnalyticsMetricsBar } from "./components/AnalyticsMetricsBar";
import { PeakPerformanceCard } from "./components/PeakPerformanceCard";
import { WeeklyVelocityChart } from "./components/WeeklyVelocityChart";
import { DashboardEngagementWidgets } from "./components/DashboardEngagementWidgets";
import { DailyBriefingCard } from "./components/DailyBriefingCard";
import { WeeklyReportCard } from "./components/WeeklyReportCard";
import { InsightsCard } from "./components/InsightsCard";
import { LevelJourneyCard } from "./components/LevelJourneyCard";
// "Today" tab: quick-check cards
import { TodayHeader } from "./today/TodayHeader";
import { TasksCard } from "./today/TasksCard";
import { HabitsCard } from "./today/HabitsCard";
import { SleepCard, StepsCard, WaterCard } from "./today/BodyCards";
import { PinnedGoalCard, pickDashboardGoal } from "./today/PinnedGoalCard";
import { useBodyDay } from "./today/useBodyDay";
import { UpgradeCard } from "./today/UpgradeCard";
import { QuestsCard } from "./today/QuestsCard";

export function DashboardView() {
  const {
    user,
    tasks,
    goals,
    toggleTask,
    addTask,
    habits,
    toggleHabitForDate,
    toggleGoalMilestone,
    loadModuleData,
    todayFocusMinutes,
    analyticsData,
    setActiveModule,
    fetchAnalytics,
    ensureAnalytics,
  } = useApp();

  // Fresh numbers when the dashboard opens (skipped if they just loaded).
  useEffect(() => {
    ensureAnalytics();
    loadModuleData("goals");
  }, [ensureAnalytics, loadModuleData]);

  const todayStr = getTodayDateString();
  const [activeTab, setActiveTab] = useState<"overview" | "analytics">(
    "overview",
  );

  // Due today or overdue, still open.
  const todayPendingTasks = tasks.filter(
    (t) => !t.completed && t.dueDate <= todayStr,
  );
  const todayDoneCount = tasks.filter((t) => isDoneToday(t, todayStr)).length;
  const todayTotal = todayDoneCount + todayPendingTasks.length;
  // Streak from real activity.
  const streak = analyticsData?.streak ?? user.streak ?? 0;

  const body = useBodyDay(todayStr);
  const { goals: bodyGoals } = body.data;

  // Today's habits (scheduled for this weekday).
  const weekday = new Date().getDay();
  const todayHabits = habits.filter((h) => !h.targetDays?.length || h.targetDays.includes(weekday));
  const habitsDone = todayHabits.filter((h) => h.completedDates.includes(todayStr)).length;

  // One number for "how much of today is done": the average of each tracker.
  const parts = [
    todayTotal ? todayDoneCount / todayTotal : null,
    todayHabits.length ? habitsDone / todayHabits.length : null,
    body.data.waterGlasses / bodyGoals.waterGoalGlasses,
    body.data.steps / bodyGoals.stepsGoal,
    body.data.sleepMinutes / bodyGoals.sleepGoalMinutes,
  ].filter((p): p is number => p !== null);
  const dayPercent = Math.round((parts.reduce((sum, p) => sum + Math.min(1, p), 0) / parts.length) * 100);

  // The whole day at 100%: celebrate once a day.
  useEffect(() => {
    if (dayPercent < 100) return;
    const key = "trymonk_day_done";
    try {
      if (localStorage.getItem(key) === todayStr) return;
      localStorage.setItem(key, todayStr);
    } catch {}
    triggerCelebrationConfetti();
  }, [dayPercent, todayStr]);

  // Ticking the last open task or habit of the day also gets confetti.
  const tickTask = (id: string) => {
    if (todayPendingTasks.length === 1 && todayPendingTasks[0].id === id) triggerCelebrationConfetti();
    toggleTask(id);
  };
  const tickHabit = (id: string, day: string) => {
    const open = todayHabits.filter((h) => !h.completedDates.includes(todayStr));
    if (open.length === 1 && open[0].id === id) triggerCelebrationConfetti();
    toggleHabitForDate(id, day);
  };

  const left = [
    todayPendingTasks.length && `${todayPendingTasks.length} ${todayPendingTasks.length === 1 ? "task" : "tasks"}`,
    todayHabits.length - habitsDone && `${todayHabits.length - habitsDone} ${todayHabits.length - habitsDone === 1 ? "habit" : "habits"}`,
  ].filter(Boolean);
  const summary = left.length ? `${left.join(" and ")} left today.` : "All clear for today.";

  const addTodayTask = (title: string) =>
    addTask({
      title,
      priority: "P3",
      dueDate: todayStr,
      category: "Work",
      tags: [],
      subtasks: [],
      completed: false,
      quadrant: "notUrgent-important",
    });

  // Purely Backend-Driven Analytics (Zero Client-Side Loops/Calculations)
  const categoryDistribution = analyticsData?.categoryDistribution || [];
  const adherenceRate = analyticsData?.weeklyAdherenceRate ?? 0;
  const habitRate = analyticsData?.habitCompletionRate ?? 0;
  const flowStateTier =
    analyticsData?.consistencyScorecard?.flowStateTier ??
    (user.streak >= 3 ? "Top 15%" : "Building Flow");
  const taskCompletionRate = analyticsData?.taskCompletionRate ?? 0;
  const weekFocusHours = String(analyticsData?.totalFocusHours ?? 0);

  return (
    <ModuleContainer>
      <TodayHeader
        name={(user.name || "there").split(" ")[0]}
        dateLabel={formatDatePretty(todayStr)}
        summary={summary}
        percent={dayPercent}
        tab={activeTab}
        onTab={setActiveTab}
        onFocus={() => setActiveModule("pomodoro")}
      />

      {/* TODAY: everything can be ticked right here */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 sm:gap-4 animate-fadeIn">
          {user.planTier === "free" && (
            <div className="lg:hidden md:col-span-2">
              <UpgradeCard />
            </div>
          )}
          {/* Today's priorities, calendar and AI tip */}
          <div className="md:col-span-2 xl:col-span-3 empty:hidden">
            <DailyBriefingCard taskCount={tasks.filter((t) => !t.completed).length} />
          </div>
          <TasksCard tasks={tasks} today={todayStr} onToggle={tickTask} onAdd={addTodayTask} onOpen={setActiveModule} />
          <HabitsCard habits={habits} today={todayStr} onToggle={tickHabit} onOpen={setActiveModule} />
          <PinnedGoalCard goal={pickDashboardGoal(goals)} onToggleMilestone={toggleGoalMilestone} onOpen={setActiveModule} />
          <WaterCard
            glasses={body.data.waterGlasses}
            goal={bodyGoals.waterGoalGlasses}
            onChange={(n) => body.set("waterGlasses", n)}
            onGoal={(n) => body.setGoal("waterGoalGlasses", n)}
          />
          <StepsCard
            steps={body.data.steps}
            goal={bodyGoals.stepsGoal}
            onChange={(n) => body.set("steps", n)}
            onGoal={(n) => body.setGoal("stepsGoal", n)}
          />
          <SleepCard
            minutes={body.data.sleepMinutes}
            goal={bodyGoals.sleepGoalMinutes}
            onChange={(n) => body.set("sleepMinutes", (cur) => Math.min(typeof n === "function" ? n(cur) : n, 24 * 60))}
            onGoal={(n) => body.setGoal("sleepGoalMinutes", n)}
          />
          <QuestsCard
            tasks={tasks}
            habits={habits}
            today={todayStr}
            focusMinutes={todayFocusMinutes}
            onOpen={setActiveModule}
          />
          <div className="md:col-span-2 xl:col-span-2">
            <WeeklyVelocityChart />
          </div>
        </div>
      )}

      {/* DEEP ANALYTICS TAB */}
      {activeTab === "analytics" && (
        <div className="space-y-4 sm:space-y-6 animate-fadeIn">
          {/* Daily score and a quote */}
          <DashboardEngagementWidgets
            tasks={tasks}
            habits={habits}
            todayStr={todayStr}
            todayFocusMinutes={todayFocusMinutes}
            onNavigate={setActiveModule}
          />

          {/* Weekly review (real numbers + optional AI write-up) */}
          <WeeklyReportCard />

          {/* 12-month trends (Pro) */}
          <InsightsCard />
          <LevelJourneyCard />

          {/* Peak Performance Highlight Banner */}
          <PeakPerformanceCard />

          {/* Core Telemetry Metrics Bar */}
          <AnalyticsMetricsBar
            user={user}
            streak={streak}
            weekFocusHours={weekFocusHours}
            todayFocusMinutes={todayFocusMinutes}
            taskRate={taskCompletionRate}
            taskLabel="All tasks done"
            taskDetail={`${analyticsData?.completedTasks ?? 0} of ${analyticsData?.totalTasks ?? 0}`}
            streakStatus={analyticsData?.streakStatus}
            onStreakChanged={fetchAnalytics}
          />

          {/* Category Distribution Breakdown */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-5 sm:p-7 rounded-2xl sm:rounded-3xl ios-card space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-card-foreground">
                  Focus Session Distribution
                </h3>
                <span className="text-[11px] text-muted-foreground font-medium">
                  By Category & Tags
                </span>
              </div>

              {categoryDistribution.length > 0 ? (
                <div className="space-y-2 pt-1">
                  {categoryDistribution.map((item) => (
                    <div key={item.tag} className="space-y-1">
                      <div className="flex justify-between text-xs font-semibold">
                        <span className="text-card-foreground">{item.tag}</span>
                        <span className="text-muted-foreground font-mono">
                          {item.pct}%
                        </span>
                      </div>
                      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${item.pct}%`,
                            backgroundColor: item.color,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-6 text-center text-xs text-muted-foreground bg-muted/30 rounded-2xl border border-dashed border-border/80">
                  <Sparkles className="w-5 h-5 mx-auto mb-1.5 text-muted-foreground opacity-50" />
                  <p>No focus categories recorded yet.</p>
                  <p className="text-[10px] text-muted-foreground/80 mt-0.5">
                    Tag tasks or complete focus sessions to see your
                    distribution.
                  </p>
                </div>
              )}
            </div>

            <div className="p-5 sm:p-7 rounded-2xl sm:rounded-3xl ios-card space-y-3 shadow-sm flex flex-col justify-between">
              <div>
                <h3 className="text-sm font-bold text-card-foreground">
                  Consistency Scorecard
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Real-time cognitive stamina rating across active weeks
                </p>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center py-2">
                <div className="p-3 rounded-2xl bg-muted/60 border border-border">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">
                    Adherence
                  </span>
                  <div className="text-xl font-bold font-mono text-emerald-500 mt-0.5">
                    {adherenceRate}%
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-muted/60 border border-border">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">
                    Habit Rate
                  </span>
                  <div className="text-xl font-bold font-mono text-primary mt-0.5">
                    {habitRate}%
                  </div>
                </div>
                <div className="p-3 rounded-2xl bg-muted/60 border border-border">
                  <span className="text-[10px] uppercase font-bold text-muted-foreground">
                    Flow State
                  </span>
                  <div className="text-xl font-bold font-mono text-amber-500 mt-0.5">
                    {flowStateTier}
                  </div>
                </div>
              </div>

              <button
                onClick={() => setActiveModule("pomodoro")}
                className="w-full py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition cursor-pointer text-center shadow-sm"
              >
                Launch Deep Work Session (+50 XP)
              </button>
            </div>
          </div>
        </div>
      )}

    </ModuleContainer>
  );
}
