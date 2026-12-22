"use client";

import React from "react";
import { cn } from "@/lib/utils";

/** Pick one of a few short options, shown as a row of pills. */
export function ChipChoice<T extends string>({
  value,
  onChange,
  options,
  label = (o: T) => o,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly T[];
  label?: (option: T) => string;
}) {
  return (
    <div role="radiogroup" className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = o === value;
        return (
          <button
            key={o}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o)}
            className={cn(
              "px-3 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer",
              on ? "bg-primary text-primary-foreground border-primary" : "bg-muted/50 border-border text-muted-foreground hover:text-foreground",
            )}
          >
            {label(o)}
          </button>
        );
      })}
    </div>
  );
}
