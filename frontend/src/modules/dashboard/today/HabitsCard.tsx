"use client";

import React from "react";
import { Flame } from "lucide-react";
import type { ActiveModuleId, HabitItem } from "@/lib/types";
import { TodayCard } from "./TodayCard";
import { Art } from "./Art";
import { useFlipList } from "@/hooks/useFlipList";
import { CheckCircle } from "@/components/ui/check-circle";

const SHOWN = 6;

/** Today's habits one per line; tap to finish. */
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
  // Done ones move to the bottom; none disappear when ticked.
  const open = due.filter((h) => !h.completedDates.includes(today));
  const done = due.filter((h) => h.completedDates.includes(today));
  const shown = [...open.slice(0, SHOWN), ...done.slice(0, SHOWN)];
  const hidden = due.length - shown.length;
  const listRef = useFlipList<HTMLUListElement>();

  return (
    <TodayCard icon={<Flame className="w-4 h-4" />} title="Habits" meta={due.length ? `${doneCount} of ${due.length}` : undefined}>
      {due.length === 0 ? (
        <button type="button" onClick={() => onOpen("habits")} className="text-xs text-muted-foreground text-left cursor-pointer hover:text-primary">
          No habits for today. <span className="text-primary font-semibold">Add one</span>
        </button>
      ) : (
        <ul ref={listRef} className="relative space-y-0.5">
          {shown.map((h) => {
            const isDone = h.completedDates.includes(today);
            return (
              <li key={h.id} data-flip={h.id}>
                <button
                  type="button"
                  onClick={() => onToggle(h.id, today)}
                  aria-pressed={isDone}
                  className="w-full flex items-center gap-2.5 py-1.5 px-1 -mx-1 rounded-lg hover:bg-muted/50 text-left cursor-pointer"
                >
                  <CheckCircle checked={isDone} color={h.color} size="sm" />
                  <span className={`flex-1 min-w-0 truncate text-sm ${isDone ? "line-through text-muted-foreground" : "text-card-foreground"}`}>{h.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {due.length > 0 && doneCount === due.length && (
        <div className="mt-auto flex items-center gap-2.5 rounded-2xl bg-emerald-500/5 border border-emerald-500/20 p-2 pr-3">
          <Art name="day-star" size={44} className="w-11 h-11 animate-float-soft" />
          <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">Every habit done today. Keep the streak going!</p>
        </div>
      )}
      {hidden > 0 && (
        <button type="button" onClick={() => onOpen("habits")} className="text-[11px] font-semibold text-primary text-left cursor-pointer">
          +{hidden} more in Habits
        </button>
      )}
    </TodayCard>
  );
}
