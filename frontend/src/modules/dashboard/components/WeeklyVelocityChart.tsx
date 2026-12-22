"use client";

import React from "react";
import { BarChart3 } from "lucide-react";
import { useApp } from "@/lib/store";

export function WeeklyVelocityChart() {
  const { analyticsData } = useApp();

  const days = analyticsData?.dailyVelocity || [];
  // Each bar is scaled to the best day of the week for that measure.
  const maxFocus = Math.max(...days.map((d) => d.focusHours ?? 0), 0);
  const maxTasks = Math.max(...days.map((d) => d.completedTasks ?? 0), 0);
  const height = (value: number, max: number) => (value > 0 && max > 0 ? Math.max(12, (value / max) * 100) : 0);

  return (
    <div className="h-full p-4 sm:p-5 rounded-3xl ios-card space-y-4 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-card-foreground flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            <span>Last 7 days</span>
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">Focus time and tasks done each day</p>
        </div>
        <div className="flex items-center gap-3 text-xs font-semibold text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-primary" /> Focus hours
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" /> Tasks done
          </span>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 sm:gap-4 pt-2 items-end h-44 border-b border-border pb-3">
        {days.map((d) => {
          const focus = d.focusHours ?? 0;
          const done = d.completedTasks ?? 0;
          return (
            <div
              key={d.date || d.day}
              title={`${d.day}: ${focus}h focus, ${done} ${done === 1 ? "task" : "tasks"} done`}
              className="flex flex-col items-center gap-2 h-full justify-end"
            >
              <div className="w-full max-w-[40px] h-full flex items-end justify-center gap-1 rounded-xl bg-muted/50 p-1">
                {[
                  { value: focus, max: maxFocus, label: `${focus}h`, color: "from-primary to-[#3B82F6]" },
                  { value: done, max: maxTasks, label: String(done), color: "from-emerald-600 to-emerald-400" },
                ].map((bar, i) => (
                  <div key={i} className="relative flex-1 h-full flex flex-col justify-end items-center">
                    {bar.value > 0 && (
                      <span className="text-[9px] font-semibold text-muted-foreground mb-0.5 tabular-nums">{bar.label}</span>
                    )}
                    <div
                      className={`w-full rounded-md bg-gradient-to-t ${bar.color} transition-all duration-500`}
                      style={{ height: bar.value > 0 ? `${height(bar.value, bar.max)}%` : "3px", opacity: bar.value > 0 ? 1 : 0.25 }}
                    />
                  </div>
                ))}
              </div>
              <span className="text-xs font-bold text-card-foreground">{d.day}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
