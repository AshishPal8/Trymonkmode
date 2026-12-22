"use client";

import React, { useEffect, useState } from "react";
import { Check, Loader2, Lock, RefreshCw, Sparkles } from "lucide-react";
import type { HabitCoachChange, HabitCoachData, HabitItem } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { useHabitStore } from "@/stores/habitStore";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { AskAi } from "@/components/ai/AskAi";

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const VERDICT: Record<string, { label: string; className: string }> = {
  strong: { label: "Strong", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  steady: { label: "Steady", className: "bg-primary/10 text-primary" },
  struggling: { label: "Needs help", className: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  new: { label: "New", className: "bg-muted text-muted-foreground" },
};

const plus30 = (t: string) => {
  const m = Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5)) + 30;
  return `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
const minutesBetween = (a: string, b: string) => Number(b.slice(0, 2)) * 60 + Number(b.slice(3, 5)) - (Number(a.slice(0, 2)) * 60 + Number(a.slice(3, 5)));

/** What the change does, in words. */
function describe(change: HabitCoachChange): string | null {
  switch (change.type) {
    case "make_smaller":
      return `Rename to “${change.newTitle}”`;
    case "change_days":
      return `Only on ${change.newDays.map((d) => DAY_NAMES[d]).join(", ")}`;
    case "change_time":
      return `Move to ${change.newTime}`;
    case "add_reminder":
      return `Remind me at ${change.newTime}`;
    default:
      return null;
  }
}

/** The full habit with the change applied (the store sends every field, so nothing else is lost). */
function applyTo(habit: HabitItem, change: HabitCoachChange): Partial<HabitItem> | null {
  const base = {
    title: habit.title,
    description: habit.description,
    category: habit.category,
    icon: habit.icon,
    timeFrom: habit.timeFrom,
    timeTo: habit.timeTo,
    targetDays: habit.targetDays,
    reminderEnabled: habit.reminderEnabled ?? false,
  };
  switch (change.type) {
    case "make_smaller":
      return { ...base, title: change.newTitle };
    case "change_days":
      return { ...base, targetDays: change.newDays };
    case "change_time": {
      const length = habit.timeFrom && habit.timeTo ? minutesBetween(habit.timeFrom, habit.timeTo) : 30;
      const end = Number(change.newTime.slice(0, 2)) * 60 + Number(change.newTime.slice(3, 5)) + (length > 0 ? length : 30);
      return { ...base, timeFrom: change.newTime, timeTo: `${String(Math.floor(end / 60) % 24).padStart(2, "0")}:${String(end % 60).padStart(2, "0")}` };
    }
    case "add_reminder":
      return habit.timeFrom
        ? { ...base, reminderEnabled: true }
        : { ...base, reminderEnabled: true, timeFrom: change.newTime, timeTo: plus30(change.newTime) };
    default:
      return null;
  }
}

export function HabitCoachModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [data, setData] = useState<HabitCoachData | null>(null);
  const [busy, setBusy] = useState(false);
  const [applied, setApplied] = useState<Set<number>>(new Set());
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const habits = useHabitStore((s) => s.habits);
  const updateHabit = useHabitStore((s) => s.updateHabit);

  useEffect(() => {
    if (!isOpen) return;
    loadMe();
    aiApi
      .habitCoach()
      .then((res) => setData(res.data.data))
      .catch((err) => toast.error(apiErrorMessage(err, "Couldn't load your habits.")));
  }, [isOpen, loadMe]);

  if (!isOpen) return null;

  const cost = featureCost(me, "habit_coach");
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;
  const coach = data?.coach ?? null;
  const habitById = (id: number) => habits.find((h) => Number(h.id) === id);

  const ask = async () => {
    setBusy(true);
    try {
      const res = await aiApi.generateHabitCoach();
      setData(res.data.data);
      setApplied(new Set());
      if (res.data.data.credits) setCredits(res.data.data.credits);
    } catch (err) {
      toast.error(apiErrorMessage(err, "The coach couldn't look at your habits. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const apply = (habitId: number, change: HabitCoachChange) => {
    const habit = habitById(habitId);
    const updates = habit && applyTo(habit, change);
    if (!habit || !updates) return toast.error("That habit has changed. Reopen the coach.");
    updateHabit(habit.id, updates);
    setApplied(new Set(applied).add(habitId));
  };

  return (
    <Modal isOpen onClose={() => !busy && onClose()} title="Habit coach" description="What your last 4 weeks show, and one small fix per habit." icon={<Sparkles className="w-4 h-4" />} maxWidth="xl">
      {!data ? (
        <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>
      ) : data.stats.habits.length === 0 ? (
        <p className="text-sm text-muted-foreground py-6 text-center">Add a habit first, then the coach can help.</p>
      ) : (
        <div className="space-y-3 pt-1">
          {coach ? (
            <div className="space-y-2">
              <p className="text-sm text-foreground">{coach.summary}</p>
              {coach.patterns.length > 0 && (
                <ul className="text-xs text-muted-foreground space-y-0.5">
                  {coach.patterns.map((p, i) => (
                    <li key={i}>• {p}</li>
                  ))}
                </ul>
              )}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              Your numbers are below. Ask the coach to spot patterns (like weekday vs weekend misses) and suggest one small fix per habit.
            </p>
          )}

          <ul className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
            {data.stats.habits.map((s) => {
              const advice = coach?.habits.find((h) => h.habitId === s.id);
              const what = advice && describe(advice.change);
              const done = applied.has(s.id);
              return (
                <li key={s.id} className="p-3 rounded-xl border border-border bg-card space-y-1.5">
                  <div className="flex items-center gap-2">
                    <p className="flex-1 min-w-0 truncate text-sm font-semibold text-foreground">{s.title}</p>
                    {advice && (
                      <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${VERDICT[advice.verdict].className}`}>{VERDICT[advice.verdict].label}</span>
                    )}
                    <span className="text-sm font-bold text-foreground tabular-nums">{s.ratePct === null ? "—" : `${s.ratePct}%`}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {s.weekdayPct !== null && `Weekdays ${s.weekdayPct}%`}
                    {s.weekendPct !== null && ` · Weekends ${s.weekendPct}%`}
                    {s.last14Pct !== null && s.previous14Pct !== null && ` · last 2 weeks ${s.last14Pct}% (was ${s.previous14Pct}%)`}
                    {s.currentStreak > 0 && ` · 🔥 ${s.currentStreak}`}
                  </p>
                  {advice && <p className="text-xs text-foreground">{advice.insight}</p>}
                  {advice && what && (
                    <div className="flex items-center justify-between gap-3 p-2 rounded-lg bg-primary/5 border border-primary/20">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-foreground">{what}</p>
                        <p className="text-[11px] text-muted-foreground">{advice.change.reason}</p>
                      </div>
                      <Button size="sm" variant={done ? "outline" : "default"} disabled={done} onClick={() => apply(s.id, advice.change)} className="shrink-0">
                        {done ? (
                          <>
                            <Check /> Applied
                          </>
                        ) : (
                          "Apply"
                        )}
                      </Button>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
            <p className="text-[10px] text-muted-foreground">{credits ? `${credits.remaining} credits left` : ""}</p>
            {notEnough ? (
              <Button onClick={() => credits?.isTrial && openUpgrade("You've used your free AI credits. Upgrade for 300 every month.")} disabled={!credits?.isTrial}>
                <Lock /> {credits?.isTrial ? "Upgrade for coaching" : "Out of credits"}
              </Button>
            ) : (
              <Button onClick={ask} disabled={busy || cost?.enabled === false} variant={coach ? "outline" : "default"}>
                {busy ? <Loader2 className="animate-spin" /> : coach ? <RefreshCw /> : <Sparkles />}
                {busy ? "Looking at your habits…" : coach ? "Ask again" : "Ask the coach"}
                {cost && !busy && <span className="font-normal opacity-70">· {cost.credits} cr</span>}
              </Button>
            )}
          </div>

          <AskAi
            topic="habits"
            placeholder="Ask the coach anything… e.g. why do I miss on weekends?"
            suggestions={["Which habit needs the most help?", "How do I stop missing weekends?", "Suggest one new tiny habit"]}
          />
        </div>
      )}
    </Modal>
  );
}
