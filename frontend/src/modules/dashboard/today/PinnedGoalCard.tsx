"use client";

import React from "react";
import { Pin, Target } from "lucide-react";
import type { ActiveModuleId, GoalItem } from "@/lib/types";
import { Bar, TodayCard } from "./TodayCard";
import { useFlipList } from "@/hooks/useFlipList";
import { CheckCircle } from "@/components/ui/check-circle";

const SHOWN = 3;

/** The pinned goal, or else the active goal due soonest. */
export function pickDashboardGoal(goals: GoalItem[]): GoalItem | undefined {
  const active = goals.filter((g) => g.status === "active");
  return (
    active.find((g) => g.isPinned) ??
    [...active].sort((a, b) => (a.deadline ?? "9999").localeCompare(b.deadline ?? "9999"))[0]
  );
}

export function PinnedGoalCard({
  goal,
  onToggleMilestone,
  onOpen,
}: {
  goal?: GoalItem;
  onToggleMilestone: (goalId: string, milestoneId: string) => void;
  onOpen: (module: ActiveModuleId) => void;
}) {
  const listRef = useFlipList<HTMLUListElement>();
  if (!goal) {
    return (
      <TodayCard icon={<Target className="w-4 h-4" />} title="Goal">
        <button type="button" onClick={() => onOpen("goals")} className="text-xs text-muted-foreground text-left cursor-pointer hover:text-primary">
          No goal yet. <span className="text-primary font-semibold">Set your first one</span>
        </button>
      </TodayCard>
    );
  }

  // Next steps first; finished ones stay below, ticked.
  const steps = [
    ...goal.milestones.filter((m) => !m.completed).slice(0, SHOWN),
    ...goal.milestones.filter((m) => m.completed).slice(-SHOWN),
  ];
  return (
    <TodayCard
      icon={goal.isPinned ? <Pin className="w-4 h-4" /> : <Target className="w-4 h-4" />}
      title={goal.isPinned ? "Pinned goal" : "Goal"}
      meta={`${goal.progress}%`}
    >
      <button type="button" onClick={() => onOpen("goals")} className="text-left text-sm font-bold text-card-foreground hover:text-primary truncate cursor-pointer">
        {goal.title}
      </button>
      <Bar value={goal.progress} />
      {steps.length > 0 ? (
        <ul ref={listRef} className="relative space-y-0.5">
          {steps.map((m) => (
            <li key={m.id} data-flip={m.id}>
              <button
                type="button"
                onClick={() => onToggleMilestone(goal.id, m.id)}
                className="w-full flex items-center gap-2.5 py-1 text-left cursor-pointer group"
              >
                <CheckCircle checked={m.completed} size="sm" />
                <span className={`flex-1 min-w-0 text-xs truncate ${m.completed ? "line-through text-muted-foreground" : "text-card-foreground"}`}>{m.title}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        goal.nextTask && <p className="text-xs text-muted-foreground truncate">Next: {goal.nextTask.title}</p>
      )}
      {!goal.isPinned && <p className="text-[11px] text-muted-foreground mt-auto">Pin a goal in Goals to keep it here.</p>}
    </TodayCard>
  );
}
