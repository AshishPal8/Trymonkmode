"use client";

import React from "react";
import { Check, Trophy } from "lucide-react";
import type { ActiveModuleId, HabitItem, TaskItem } from "@/lib/types";
import { TodayCard } from "./TodayCard";
import { Art } from "./Art";

/** Three small daily wins: one focus sprint, two tasks, two habits. */
export function QuestsCard({
  tasks,
  habits,
  today,
  focusMinutes,
  onOpen,
}: {
  tasks: TaskItem[];
  habits: HabitItem[];
  today: string;
  focusMinutes: number;
  onOpen: (module: ActiveModuleId) => void;
}) {
  const tasksDone = tasks.filter((t) => t.completed && t.dueDate === today).length;
  const habitsDone = habits.filter((h) => h.completedDates.includes(today)).length;

  const quests = [
    { title: "25-min focus sprint", xp: 30, have: Math.min(focusMinutes, 25), need: 25, unit: "m", module: "pomodoro" as const },
    { title: "Finish 2 tasks", xp: 25, have: Math.min(tasksDone, 2), need: 2, unit: "", module: "tasks" as const },
    { title: "Do 2 habits", xp: 25, have: Math.min(habitsDone, 2), need: 2, unit: "", module: "habits" as const },
  ];
  const doneCount = quests.filter((q) => q.have >= q.need).length;

  return (
    <TodayCard icon={<Trophy className="w-4 h-4" />} title="Daily quests" meta={`${doneCount} of 3`}>
      <div className="flex items-center gap-3 -mt-1">
        <Art name="quest-trophy" size={64} className={`w-16 h-16 shrink-0 ${doneCount === 3 ? "animate-float-soft" : doneCount === 0 ? "grayscale-[60%] opacity-80" : ""}`} />
        <p className="text-xs text-muted-foreground">
          {doneCount === 3 ? "All three done. +80 XP earned 🎉" : "Three small wins for today. Up to 80 XP."}
        </p>
      </div>
      <ul className="space-y-1.5">
        {quests.map((q) => {
          const done = q.have >= q.need;
          return (
            <li key={q.title}>
              <button
                type="button"
                onClick={() => onOpen(q.module)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-xl border text-left transition cursor-pointer ${
                  done ? "bg-emerald-500/5 border-emerald-500/20" : "bg-muted/40 border-border hover:border-primary/40"
                }`}
              >
                <span
                  className={`w-[18px] h-[18px] rounded-full flex items-center justify-center shrink-0 ${
                    done ? "bg-emerald-500 text-white" : "border-2 border-muted-foreground/40"
                  }`}
                >
                  {done && <Check className="w-3 h-3" strokeWidth={3} />}
                </span>
                <span className={`flex-1 min-w-0 truncate text-xs ${done ? "line-through text-muted-foreground" : "font-medium text-card-foreground"}`}>
                  {q.title}
                </span>
                <span className="text-[10px] text-muted-foreground tabular-nums">
                  {q.have}/{q.need}
                  {q.unit}
                </span>
                <span className="text-[10px] font-bold text-amber-500">+{q.xp}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </TodayCard>
  );
}
