"use client";

import React from "react";
import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

/** Colours a habit can have. The first one is the default. */
export const HABIT_COLORS = [
  "#3B82F6", // blue
  "#22C55E", // green
  "#F59E0B", // amber
  "#EF4444", // red
  "#EC4899", // pink
  "#8B5CF6", // purple
  "#14B8A6", // teal
  "#F97316", // orange
  "#0EA5E9", // sky
  "#64748B", // slate
];

export const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const DAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

/** A row of colour dots; the picked one gets a ring and a tick. */
export function HabitColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  return (
    <div role="radiogroup" aria-label="Colour" className="flex flex-wrap gap-2.5">
      {HABIT_COLORS.map((hex) => {
        const on = value.toLowerCase() === hex.toLowerCase();
        return (
          <button
            key={hex}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={hex}
            onClick={() => onChange(hex)}
            style={{ backgroundColor: hex, boxShadow: on ? `0 0 0 3px var(--card), 0 0 0 5px ${hex}` : undefined }}
            className={cn("w-7 h-7 rounded-full flex items-center justify-center transition cursor-pointer", !on && "hover:scale-110")}
          >
            {on && <Check className="w-3.5 h-3.5 text-white" strokeWidth={3} />}
          </button>
        );
      })}
    </div>
  );
}

/** Which days of the week the habit is for. "Every day" unless the user picks. */
export function HabitDaysPicker({ value, onChange }: { value: number[]; onChange: (days: number[]) => void }) {
  return (
    <div className="flex gap-1.5" role="group" aria-label="Days">
      {DAY_LETTERS.map((letter, day) => {
        const on = value.includes(day);
        return (
          <button
            key={day}
            type="button"
            aria-pressed={on}
            onClick={() => {
              const next = on ? value.filter((d) => d !== day) : [...value, day].sort();
              if (next.length) onChange(next);
            }}
            className={cn(
              "w-8 h-8 rounded-full text-xs font-bold transition cursor-pointer",
              on ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground hover:text-foreground",
            )}
          >
            {letter}
          </button>
        );
      })}
    </div>
  );
}
