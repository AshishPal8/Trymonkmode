"use client";

import React from "react";
import { Flame } from "lucide-react";
import type { ActiveModuleId, HabitItem } from "@/lib/types";
import { TodayCard } from "./TodayCard";
import { Art } from "./Art";
import { CheckCircle } from "@/components/ui/check-circle";

const SHOWN = 6;

/** Today's habits as tap-to-finish pills. */
export function HabitsCard({
  habits,
  today,
  onToggle,
  onOpen,
}: {
  habits: HabitItem[];
  today: string;
  onToggle: (id: string, day: string) => void;
  onOpen: (module: ActiveModuleId) => void;
}) {
  const weekday = new Date(`${today}T12:00:00`).getDay();
  const due = habits.filter((h) => !h.targetDays?.length || h.targetDays.includes(weekday));
  const doneCount = due.filter((h) => h.completedDates.includes(today)).length;
  const shown = due.slice(0, SHOWN);

  return (
    <TodayCard icon={<Flame className="w-4 h-4" />} title="Habits" meta={due.length ? `${doneCount} of ${due.length}` : undefined}>
      {due.length === 0 ? (
        <button type="button" onClick={() => onOpen("habits")} className="text-xs text-muted-foreground text-left cursor-pointer hover:text-primary">
          No habits for today. <span className="text-primary font-semibold">Add one</span>
        </button>
      ) : (
        <div className="flex flex-wrap gap-2">
          {shown.map((h) => {
            const isDone = h.completedDates.includes(today);
            return (
              <button
                key={h.id}
                type="button"
                onClick={() => onToggle(h.id, today)}
                aria-pressed={isDone}
                className={`max-w-full flex items-center gap-1.5 pl-1.5 pr-3 py-1.5 rounded-full text-xs font-semibold border transition active:scale-95 cursor-pointer ${
                  isDone ? "bg-muted/60 border-border text-muted-foreground" : "bg-muted/40 border-border text-card-foreground hover:border-primary/50"
                }`}
              >
                <CheckCircle checked={isDone} color={h.color} size="sm" />
                <span className="truncate">{h.title}</span>
              </button>
            );
          })}
        </div>
      )}
      {due.length > 0 && doneCount === due.length && (
        <div className="mt-auto flex items-center gap-2.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 p-2 pr-3">
          <Art name="day-star" size={44} className="w-11 h-11 animate-float-soft" />
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Every habit done today. Keep the streak going!</p>
        </div>
      )}
      {due.length > SHOWN && (
        <button type="button" onClick={() => onOpen("habits")} className="text-[11px] font-semibold text-primary text-left cursor-pointer">
          +{due.length - SHOWN} more in Habits
        </button>
      )}
    </TodayCard>
  );
}
