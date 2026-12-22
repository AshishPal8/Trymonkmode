"use client";

import React from "react";
import { Check } from "lucide-react";
import type { PriorityLevel } from "@/lib/types";
import { cn } from "@/lib/utils";

/**
 * Three priorities people actually use. Stored as P1/P2/P3; older P4 tasks
 * count as Low.
 */
export const PRIORITIES: { value: PriorityLevel; label: string; color: string }[] = [
  { value: "P1", label: "High", color: "#EF4444" },
  { value: "P2", label: "Medium", color: "#F59E0B" },
  { value: "P3", label: "Low", color: "#22C55E" },
];

/** Dot colour for a task's priority (P4 = Low). */
export const priorityColor = (p: PriorityLevel) => PRIORITIES.find((x) => x.value === p)?.color ?? PRIORITIES[2].color;

/** Label for a task's priority (P4 = Low). */
export const priorityLabel = (p: PriorityLevel) => PRIORITIES.find((x) => x.value === p)?.label ?? "Low";

/** Three filled circles: red High, yellow Medium, green Low. */
export function PriorityPicker({ value, onChange }: { value: PriorityLevel; onChange: (p: PriorityLevel) => void }) {
  const selected = value === "P4" ? "P3" : value;
  return (
    <div role="radiogroup" aria-label="Priority" className="flex items-center gap-3">
      {PRIORITIES.map((p) => {
        const on = selected === p.value;
        return (
          <button
            key={p.value}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(p.value)}
            className="flex items-center gap-1.5 cursor-pointer group"
          >
            <span
              style={{ backgroundColor: p.color, boxShadow: on ? `0 0 0 3px var(--card), 0 0 0 5px ${p.color}` : undefined }}
              className={cn("w-6 h-6 rounded-full flex items-center justify-center transition", on ? "scale-105" : "opacity-60 group-hover:opacity-100")}
            >
              {on && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
            </span>
            <span className={cn("text-xs font-semibold", on ? "text-foreground" : "text-muted-foreground")}>{p.label}</span>
          </button>
        );
      })}
    </div>
  );
}
