"use client";

import React, { useState } from "react";
import { ListChecks, Plus } from "lucide-react";
import type { ActiveModuleId, TaskItem } from "@/lib/types";
import { TodayCard } from "./TodayCard";
import { priorityColor } from "@/components/tasks/PriorityPicker";
import { useFlipList } from "@/hooks/useFlipList";
import { isDoneToday } from "@/lib/utils";
import { CheckCircle } from "@/components/ui/check-circle";

const RANK: Record<string, number> = { P1: 0, P2: 1, P3: 2, P4: 3 };
const SHOWN = 6;

/** Today's tasks (and anything overdue): tick them off or add one. */
export function TasksCard({
  tasks,
  today,
  onToggle,
  onAdd,
  onOpen,
}: {
  tasks: TaskItem[];
  today: string;
  onToggle: (id: string) => void;
  onAdd: (title: string) => void;
  onOpen: (module: ActiveModuleId) => void;
}) {
  const [title, setTitle] = useState("");
  const listRef = useFlipList<HTMLUListElement>();
  const open = tasks
    .filter((t) => !t.completed && t.dueDate <= today)
    .sort((a, b) => (RANK[a.priority] ?? 9) - (RANK[b.priority] ?? 9) || a.dueDate.localeCompare(b.dueDate));
  // Done ones stay, ticked, at the bottom (latest first).
  const done = tasks
    .filter((t) => isDoneToday(t, today))
    .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? ""));
  const list = [...open.slice(0, SHOWN), ...done.slice(0, SHOWN)];
  const hidden = open.length + done.length - list.length;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAdd(title.trim());
    setTitle("");
  };

  return (
    <TodayCard icon={<ListChecks className="w-4 h-4" />} title="Today's tasks" meta={`${done.length} of ${open.length + done.length}`}>
      {list.length === 0 && <p className="text-xs text-muted-foreground py-1">Nothing due today. Add one below.</p>}
      <ul ref={listRef} className="relative space-y-0.5">
        {list.map((t) => (
          <li key={t.id} data-flip={t.id}>
            <button
              type="button"
              onClick={() => onToggle(t.id)}
              className="w-full flex items-center gap-2.5 py-1.5 px-1 -mx-1 rounded-lg hover:bg-muted/50 text-left cursor-pointer group"
            >
              <CheckCircle checked={t.completed} size="sm" />
              <span className={`flex-1 min-w-0 truncate text-sm ${t.completed ? "line-through text-muted-foreground" : "text-card-foreground"}`}>{t.title}</span>
              {!t.completed && t.dueDate < today && <span className="text-[10px] font-semibold text-rose-500">Overdue</span>}
              {!t.completed && <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: priorityColor(t.priority) }} />}
            </button>
          </li>
        ))}
      </ul>
      {hidden > 0 && (
        <button type="button" onClick={() => onOpen("tasks")} className="text-[11px] font-semibold text-primary text-left cursor-pointer">
          +{hidden} more in Tasks
        </button>
      )}
      <form onSubmit={submit} className="mt-auto flex items-center gap-2 rounded-xl bg-muted/40 border border-border px-2.5">
        <Plus className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Add a task for today"
          maxLength={255}
          className="flex-1 min-w-0 h-9 bg-transparent text-xs outline-none placeholder:text-muted-foreground/70"
        />
      </form>
    </TodayCard>
  );
}
