"use client";

import React, { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";

const SPARKS = [0, 45, 90, 135, 180, 225, 270, 315];

/**
 * The round tick used for tasks and habits, so both look the same.
 * It only draws the circle: put it inside your own button.
 * When it turns checked it pops like a bubble, sends a ring out and throws
 * a few sparkles, so finishing something feels good.
 */
export function CheckCircle({
  checked,
  color = "var(--primary)",
  size = "md",
  className,
}: {
  checked: boolean;
  /** Fill colour when done (and a tint of it for the empty ring). */
  color?: string;
  size?: "sm" | "md";
  className?: string;
}) {
  // Count each time it goes from empty to done; the key restarts the animations.
  const [prev, setPrev] = useState(checked);
  const [burst, setBurst] = useState(0);
  // The burst that has finished playing, so its leftovers are removed.
  const [ended, setEnded] = useState(0);
  const anchor = useRef<HTMLSpanElement>(null);
  if (prev !== checked) {
    setPrev(checked);
    if (checked) setBurst((b) => b + 1);
  }

  const box = size === "sm" ? "w-[18px] h-[18px]" : "w-5 h-5";
  return (
    <span ref={anchor} className={cn("relative inline-flex shrink-0", box, className)} aria-hidden>
      <span
        key={`c${burst}`}
        style={
          checked
            ? { backgroundColor: color, borderColor: color }
            : { borderColor: `color-mix(in srgb, ${color} 45%, transparent)` }
        }
        className={cn(
          "absolute inset-0 rounded-full border-2 flex items-center justify-center transition-colors duration-150",
          burst > 0 && checked && "animate-check-pop",
        )}
      >
        {checked && (
          <svg viewBox="0 0 24 24" className={cn("text-white", size === "sm" ? "w-3 h-3" : "w-3.5 h-3.5")} fill="none">
            <path
              d="M5 12.5l4.5 4.5L19 7.5"
              stroke="currentColor"
              strokeWidth={3.2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className={burst > 0 ? "animate-check-draw" : undefined}
              style={{ strokeDasharray: 24 }}
            />
          </svg>
        )}
      </span>

      {/* Ring and sparkles go on <body>, above every card, so no card edge or
          neighbouring row can cut them off. Placed over the circle when they mount. */}
      {burst > 0 && checked && ended !== burst &&
        createPortal(
          <span
            key={`b${burst}`}
            ref={(el) => {
              const at = anchor.current?.getBoundingClientRect();
              if (el && at) {
                el.style.left = `${at.left}px`;
                el.style.top = `${at.top}px`;
                el.style.width = `${at.width}px`;
                el.style.height = `${at.height}px`;
              }
            }}
            className="pointer-events-none fixed z-[1000]"
          >
            <span className="absolute inset-0 rounded-full border-2 animate-check-ring" style={{ borderColor: color }} />
            {SPARKS.map((deg, i) => (
              <span
                key={deg}
                className="absolute left-1/2 top-1/2 -ml-[2.5px] -mt-[2.5px] w-[5px] h-[5px] rounded-full animate-check-spark"
                style={{ "--a": `${deg}deg`, backgroundColor: i % 2 ? "#FBBF24" : color } as React.CSSProperties}
                onAnimationEnd={i === 0 ? () => setEnded(burst) : undefined}
              />
            ))}
          </span>,
          document.body,
        )}
    </span>
  );
}
