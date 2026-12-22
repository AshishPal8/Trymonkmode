"use client";

import React, { useState } from "react";

export interface BarDatum {
  key: string;
  /** Axis label under the bar ("" to skip, for dense charts). */
  label: string;
  value: number;
  /** Tooltip text, e.g. "Aug 2026 · 12h 30m". */
  tooltip: string;
}

interface BarChartProps {
  data: BarDatum[];
  /** Plot height in px. */
  height?: number;
  /** Accessible name (also the caption of the hidden table). */
  title: string;
  /** Highlight one bar (e.g. the current month) with the stronger shade. */
  highlightKey?: string;
}

/**
 * One-series vertical bar chart: thin bars with 4px rounded tops anchored to
 * the baseline, recessive labels, a hover/focus tooltip, and a hidden table
 * for screen readers. One hue (primary); the highlighted bar is the full
 * shade, others a lighter step of the same hue.
 */
export function BarChart({ data, height = 120, title, highlightKey }: BarChartProps) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(1, ...data.map((d) => d.value));
  const index = data.findIndex((d) => d.key === active);
  const current = index >= 0 ? data[index] : null;
  // Tooltip sits above the hovered bar; near the edges it's pinned so it isn't cut off.
  const position = index / Math.max(1, data.length - 1);
  const shift = position < 0.15 ? "0%" : position > 0.85 ? "-100%" : "-50%";

  return (
    <figure className="relative" aria-label={title}>
      <div className="relative flex items-end gap-[2px]" style={{ height }} onMouseLeave={() => setActive(null)}>
        {/* Baseline */}
        <div className="absolute inset-x-0 bottom-0 h-px bg-border" aria-hidden />
        {data.map((d) => {
          const h = d.value > 0 ? Math.max(3, Math.round((d.value / max) * (height - 4))) : 0;
          const strong = highlightKey ? d.key === highlightKey : true;
          return (
            <button
              key={d.key}
              type="button"
              tabIndex={0}
              onMouseEnter={() => setActive(d.key)}
              onFocus={() => setActive(d.key)}
              onBlur={() => setActive(null)}
              aria-label={d.tooltip}
              // The hit area is the full column, bigger than the bar.
              className="relative flex-1 h-full flex items-end justify-center cursor-default focus:outline-none group"
            >
              <span
                className={`block w-full max-w-[22px] rounded-t-[4px] transition-opacity ${strong ? "bg-primary" : "bg-primary/45"} ${
                  active && active !== d.key ? "opacity-60" : ""
                } group-focus-visible:ring-2 group-focus-visible:ring-ring`}
                style={{ height: h }}
              />
            </button>
          );
        })}
        {current && (
          <div
            role="status"
            className="pointer-events-none absolute -top-2 whitespace-nowrap rounded-lg border border-border bg-popover px-2 py-1 text-[11px] font-medium text-popover-foreground shadow-md z-10"
            style={{ left: `${((index + 0.5) / data.length) * 100}%`, transform: `translate(${shift}, -100%)` }}
          >
            {current.tooltip}
          </div>
        )}
      </div>
      <div className="flex gap-[2px] mt-1" aria-hidden>
        {data.map((d) => (
          // Width 0 + visible overflow: short labels can sit under thin bars without being cut.
          <span key={d.key} className="flex-1 min-w-0 flex justify-center text-[10px] text-muted-foreground tabular-nums">
            <span className="w-0 flex justify-center overflow-visible whitespace-nowrap">{d.label}</span>
          </span>
        ))}
      </div>
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {data.map((d) => (
            <tr key={d.key}>
              <th scope="row">{d.key}</th>
              <td>{d.tooltip}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
