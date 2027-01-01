"use client";

import React, { useEffect, useState } from "react";
import { priorityColor, priorityLabel } from "@/components/tasks/PriorityPicker";
import { CalendarClock, Clock, Crown, Flame, Sparkles } from "lucide-react";
import type { DailyBriefing, PriorityLevel } from "@/lib/types";
import { aiApi } from "@/lib/api";
import { useBillingStore } from "@/stores/billingStore";
import { useUIStore } from "@/stores/uiStore";
import { Button } from "@/components/ui/button";
import { Art } from "../today/Art";

// One fetch per few minutes, even if the dashboard re-mounts.
const FRESH_MS = 2 * 60 * 1000;
let cache: { data: DailyBriefing; at: number; taskCount: number } | null = null;
let inFlight: Promise<DailyBriefing> | null = null;

/** Dashboard: today's top priorities (code) + one AI tip a day (Pro). */
export function DailyBriefingCard({ taskCount }: { taskCount: number }) {
  const [data, setData] = useState<DailyBriefing | null>(cache?.data ?? null);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const setActiveModule = useUIStore((s) => s.setActiveModule);

  // Refresh when tasks change (ticked, added). Waits a moment so the burst of
  // changes while the dashboard loads becomes one request.
  useEffect(() => {
    if (cache && Date.now() - cache.at < FRESH_MS && cache.taskCount === taskCount) return;
    const timer = setTimeout(() => {
      inFlight ??= aiApi
        .briefing()
        .then((res) => {
          cache = { data: res.data.data, at: Date.now(), taskCount };
          return res.data.data as DailyBriefing;
        })
        .finally(() => {
          inFlight = null;
        });
      inFlight.then(setData).catch(() => {});
    }, 600);
    return () => clearTimeout(timer);
  }, [taskCount]);

  if (!data) return null;
  const nothing = data.priorities.length === 0 && data.events.length === 0;

  return (
    <section className="relative overflow-hidden p-4 sm:p-5 sm:pr-44 sm:min-h-[10.5rem] rounded-3xl ios-card border border-border space-y-3" aria-labelledby="briefing-title">
      <div aria-hidden className="hidden sm:flex absolute right-6 inset-y-0 items-center">
        <Art name="panther-hi" size={144} className="w-36 h-36 animate-float-soft" />
      </div>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="briefing-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-primary" /> Here&apos;s your day
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {data.openCount} open {data.openCount === 1 ? "task" : "tasks"}
            {data.overdueCount > 0 && ` · ${data.overdueCount} overdue`}
            {data.habits.due > 0 && ` · habits ${data.habits.done}/${data.habits.due}`}
            {data.bestTime && ` · you focus best in the ${data.bestTime}`}
          </p>
        </div>
      </div>

      {nothing ? (
        <p className="text-xs text-muted-foreground">Nothing due today. Get ahead with Plan my day, or take a rest. 🌿</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {data.priorities.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Top priorities</p>
              <ul className="space-y-1">
                {data.priorities.map((p) => (
                  <li key={p.id}>
                    <button
                      type="button"
                      onClick={() => setActiveModule("tasks")}
                      className="w-full flex items-center gap-2 text-left text-xs px-2.5 py-2 rounded-xl bg-muted/40 hover:bg-muted transition cursor-pointer"
                    >
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: priorityColor(p.priority as PriorityLevel) }} aria-hidden />
                      <span className="flex-1 min-w-0 truncate text-foreground font-medium">{p.title}</span>
                      {p.overdue && <span className="text-[10px] font-bold text-rose-600 dark:text-rose-400">Overdue</span>}
                      {p.dueTime && (
                        <span className="text-[10px] text-muted-foreground inline-flex items-center gap-0.5 tabular-nums">
                          <Clock className="w-2.5 h-2.5" aria-hidden /> {p.dueTime}
                        </span>
                      )}
                      <span className="text-[10px] font-semibold text-muted-foreground">{priorityLabel(p.priority as PriorityLevel)}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {data.events.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">On your calendar</p>
              <ul className="space-y-1">
                {data.events.map((e, i) => (
                  <li key={i} className="flex items-center gap-2 text-xs px-2.5 py-2 rounded-xl bg-muted/40">
                    <CalendarClock className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden />
                    <span className="tabular-nums text-muted-foreground">{e.start}–{e.end}</span>
                    <span className="truncate text-foreground">{e.title}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}

      {data.tip ? (
        <div className="flex items-start gap-2 p-3 rounded-xl border border-primary/25 bg-primary/5">
          <Flame className="w-4 h-4 text-primary shrink-0 mt-0.5" aria-hidden />
          <p className="text-xs text-foreground leading-relaxed">
            <span className="font-semibold">AI tip: </span>
            {data.tip}
          </p>
        </div>
      ) : (
        data.tipLocked &&
        !nothing && (
          <div className="hidden lg:flex items-center justify-between gap-3 p-3 rounded-xl border border-dashed border-border">
            <p className="text-[11px] text-muted-foreground">Monk Pro adds a daily AI tip on what to do first, based on your tasks and focus habits.</p>
            <Button size="sm" variant="outline" onClick={() => openUpgrade()} className="shrink-0">
              <Crown /> Pro
            </Button>
          </div>
        )
      )}
    </section>
  );
}
