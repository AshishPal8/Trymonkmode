"use client";

import React, { useState } from "react";
import { Crown, Target } from "lucide-react";
import { usersApi, apiErrorMessage } from "@/lib/api";
import { useFocusStore } from "@/stores/focusStore";
import { useUserStore } from "@/stores/userStore";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

const GOAL_HOURS = [5, 10, 15, 20, 25, 30, 40];
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ""}` : `${min}m`);

/** Monday of this week, local time, as YYYY-MM-DD. */
function weekStart(): string {
  const d = new Date();
  const back = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - back);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Focus Timer → this week's focus vs the user's weekly target (Pro). */
export function WeeklyFocusGoal() {
  const sessions = useFocusStore((s) => s.focusSessions);
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const [editing, setEditing] = useState(false);
  const isPro = user.planTier !== "free";
  const goal = isPro ? user.weeklyFocusGoalMinutes ?? null : null;

  const monday = weekStart();
  const minutes = sessions
    .filter((s) => (s.timestamp || s.date || s.completedAt || "").slice(0, 10) >= monday)
    .reduce((n, s) => n + (s.durationMinutes || 0), 0);

  const save = async (hours: number | null) => {
    const value = hours ? hours * 60 : null;
    setUser({ ...user, weeklyFocusGoalMinutes: value });
    setEditing(false);
    try {
      await usersApi.updateProfile({ weeklyFocusGoalMinutes: value });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save your goal."));
    }
  };

  if (!goal || editing) {
    return (
      <div className="p-4 rounded-2xl ios-card border border-border space-y-2.5">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-primary" />
          <p className="text-sm font-bold text-foreground">Weekly focus goal</p>
          {!isPro && (
            <span className="ml-auto text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary inline-flex items-center gap-1">
              <Crown className="w-3 h-3" /> Pro
            </span>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          {hm(minutes)} focused so far this week. Pick a target and watch the ring fill up.
        </p>
        <div className="flex flex-wrap gap-1.5">
          {GOAL_HOURS.map((h) => (
            <button
              key={h}
              type="button"
              onClick={() => (isPro ? save(h) : openUpgrade("Weekly focus goals are part of Monk Pro."))}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                goal === h * 60 ? "bg-primary text-primary-foreground border-transparent" : "border-border text-foreground hover:border-primary/50"
              }`}
            >
              {h}h
            </button>
          ))}
          {goal && (
            <Button size="sm" variant="ghost" onClick={() => save(null)}>
              Remove goal
            </Button>
          )}
        </div>
      </div>
    );
  }

  const pct = Math.min(100, Math.round((minutes / goal) * 100));
  const r = 30;
  const c = 2 * Math.PI * r;
  const daysLeft = 7 - ((new Date().getDay() + 6) % 7);
  const perDay = Math.max(0, Math.ceil((goal - minutes) / Math.max(1, daysLeft)));

  return (
    <div className="p-4 rounded-2xl ios-card border border-border flex items-center gap-4">
      <svg width="76" height="76" viewBox="0 0 76 76" role="img" aria-label={`${pct}% of weekly goal`} className="shrink-0">
        <circle cx="38" cy="38" r={r} fill="none" stroke="var(--muted)" strokeWidth="8" />
        <circle
          cx="38"
          cy="38"
          r={r}
          fill="none"
          stroke="var(--primary)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={c}
          strokeDashoffset={c - (pct / 100) * c}
          transform="rotate(-90 38 38)"
        />
        <text x="38" y="42" textAnchor="middle" className="fill-foreground" style={{ fontSize: 14, fontWeight: 700 }}>
          {pct}%
        </text>
      </svg>
      <div className="flex-1 min-w-0 space-y-0.5">
        <p className="text-sm font-bold text-foreground">
          {hm(minutes)} <span className="text-muted-foreground font-normal">of {hm(goal)} this week</span>
        </p>
        <p className="text-xs text-muted-foreground">
          {minutes >= goal ? "Goal reached. Anything more is a bonus. 🎉" : `About ${hm(perDay)} a day for the next ${daysLeft} ${daysLeft === 1 ? "day" : "days"} gets you there.`}
        </p>
      </div>
      <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
        Change
      </Button>
    </div>
  );
}
