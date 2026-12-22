"use client";

import React, { useEffect, useState } from "react";
import { Crown, GripVertical } from "lucide-react";
import type { CalendarEvent, TaskItem } from "@/lib/types";
import { getTodayDateString } from "@/lib/utils";
import { useTaskStore } from "@/stores/taskStore";
import { useUserStore } from "@/stores/userStore";
import { useBillingStore } from "@/stores/billingStore";
import { useUIStore } from "@/stores/uiStore";

const START_HOUR = 6;
const END_HOUR = 23;
const ROW = 44; // px per hour
const TASK_MINUTES = 30; // tasks have no length; show them as 30-minute blocks

const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const toTime = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
const hourLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric" });

interface Props {
  date: string;
  events: CalendarEvent[];
}

/**
 * Calendar (day/week) → time-blocking (Pro): drag a task with no time onto
 * the day's timeline to give it a slot, or drag a timed task to move it.
 */
export function TimeBlockPlanner({ date, events }: Props) {
  const tasks = useTaskStore((s) => s.tasks);
  const updateTask = useTaskStore((s) => s.updateTask);
  const isPro = useUserStore((s) => s.user.planTier) !== "free";
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const [hoverMin, setHoverMin] = useState<number | null>(null);
  const loadModuleData = useUIStore((s) => s.loadModuleData);

  // The calendar page doesn't load tasks by itself.
  useEffect(() => {
    loadModuleData("tasks");
  }, [loadModuleData]);

  const today = getTodayDateString();
  const open = tasks.filter((t) => !t.completed);
  const timed = open.filter((t) => t.dueDate === date && t.dueTime && /^\d{2}:\d{2}$/.test(t.dueTime));
  // Unscheduled: due this day (or overdue, when looking at today) with no time.
  const unscheduled = open.filter((t) => !t.dueTime && (t.dueDate === date || (date === today && t.dueDate < today))).slice(0, 30);

  const place = (task: TaskItem, minutes: number) => {
    if (!isPro) return openUpgrade("Time-blocking tasks on your calendar is part of Monk Pro.");
    const clamped = Math.min(END_HOUR * 60 - TASK_MINUTES, Math.max(START_HOUR * 60, minutes));
    updateTask(task.id, { dueDate: date, dueTime: toTime(clamped) }, { silent: true });
  };

  const minuteAt = (e: React.DragEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const y = e.clientY - rect.top;
    // Snap to half hours.
    return START_HOUR * 60 + Math.round(((y / ROW) * 60) / 30) * 30;
  };

  const onDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/task-id");
    const task = tasks.find((t) => t.id === id);
    setHoverMin(null);
    if (task) place(task, minuteAt(e));
  };

  const block = (start: number, end: number) => ({
    top: ((start - START_HOUR * 60) / 60) * ROW,
    height: Math.max(18, ((end - start) / 60) * ROW - 2),
  });
  const hours = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

  return (
    <div className="grid md:grid-cols-[1fr_15rem] gap-4">
      {/* Timeline */}
      <div className="relative rounded-2xl border border-border bg-muted/20 overflow-hidden" aria-label={`Timeline for ${date}`}>
        <div
          className="relative ml-12"
          style={{ height: hours.length * ROW }}
          onDragOver={(e) => {
            e.preventDefault();
            setHoverMin(minuteAt(e));
          }}
          onDragLeave={() => setHoverMin(null)}
          onDrop={onDrop}
        >
          {hours.map((h, i) => (
            <div key={h} className="absolute inset-x-0 border-t border-border/60" style={{ top: i * ROW }}>
              <span className="absolute -left-12 -top-2 w-10 text-right text-[10px] text-muted-foreground tabular-nums">{hourLabel(h)}</span>
            </div>
          ))}

          {hoverMin !== null && (
            <div className="absolute inset-x-1 rounded-lg border-2 border-dashed border-primary bg-primary/10 pointer-events-none" style={block(hoverMin, hoverMin + TASK_MINUTES)}>
              <span className="text-[10px] font-bold text-primary px-1.5">{toTime(hoverMin)}</span>
            </div>
          )}

          {events
            .filter((ev) => /^\d{2}:\d{2}$/.test(ev.startTime) && /^\d{2}:\d{2}$/.test(ev.endTime))
            .map((ev) => (
              <div
                key={ev.id}
                className="absolute left-1 right-1/2 rounded-lg px-2 py-1 text-[11px] text-white overflow-hidden"
                style={{ ...block(toMin(ev.startTime), toMin(ev.endTime)), backgroundColor: ev.color || "var(--primary)" }}
                title={`${ev.title} · ${ev.startTime}–${ev.endTime}`}
              >
                <p className="font-semibold truncate">{ev.title}</p>
                <p className="opacity-80 tabular-nums">
                  {ev.startTime}–{ev.endTime}
                </p>
              </div>
            ))}

          {timed.map((t) => (
            <div
              key={t.id}
              draggable={isPro}
              onDragStart={(e) => e.dataTransfer.setData("text/task-id", t.id)}
              className={`absolute left-1/2 right-1 rounded-lg px-2 py-1 text-[11px] bg-card border border-primary/40 text-foreground overflow-hidden ${isPro ? "cursor-grab active:cursor-grabbing" : ""}`}
              style={block(toMin(t.dueTime!), toMin(t.dueTime!) + TASK_MINUTES)}
              title={`${t.title} · ${t.dueTime}`}
            >
              <p className="font-semibold truncate">
                <span className="text-primary tabular-nums">{t.dueTime}</span> {t.title}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Unscheduled tasks */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-foreground">Unscheduled</p>
          {!isPro && (
            <button type="button" onClick={() => openUpgrade("Time-blocking tasks on your calendar is part of Monk Pro.")} className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary inline-flex items-center gap-1 cursor-pointer">
              <Crown className="w-3 h-3" /> Pro
            </button>
          )}
        </div>
        <p className="text-[11px] text-muted-foreground">Drag a task onto the timeline, or pick a time.</p>
        {unscheduled.length === 0 ? (
          <p className="text-[11px] text-muted-foreground py-3 text-center rounded-xl bg-muted/30">Every task for this day has a time. 👌</p>
        ) : (
          <ul className="space-y-1.5">
            {unscheduled.map((t) => (
              <li
                key={t.id}
                draggable={isPro}
                onDragStart={(e) => e.dataTransfer.setData("text/task-id", t.id)}
                className={`flex items-center gap-1.5 p-2 rounded-xl border border-border bg-card text-xs ${isPro ? "cursor-grab active:cursor-grabbing" : ""}`}
              >
                <GripVertical className="w-3.5 h-3.5 text-muted-foreground shrink-0" aria-hidden />
                <span className="flex-1 min-w-0 truncate text-foreground" title={t.title}>
                  {t.title}
                  {t.dueDate < date && <span className="text-rose-500 text-[10px] font-semibold"> · overdue</span>}
                </span>
                <input
                  type="time"
                  step={1800}
                  aria-label={`Time for ${t.title}`}
                  onChange={(e) => e.target.value && place(t, toMin(e.target.value))}
                  className="w-[72px] bg-muted/60 rounded-md px-1 py-0.5 text-[10px] text-foreground"
                />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
