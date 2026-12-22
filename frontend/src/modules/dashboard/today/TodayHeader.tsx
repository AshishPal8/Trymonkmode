"use client";

import React from "react";
import { BarChart3, LayoutDashboard, Play } from "lucide-react";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Button } from "@/components/ui/button";

function greeting(hour: number) {
  if (hour < 5) return "Still up";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

/** Date, greeting, how much of today is done, and the Overview / Analytics switch. */
export function TodayHeader({
  name,
  dateLabel,
  summary,
  percent,
  tab,
  onTab,
  onFocus,
}: {
  name: string;
  dateLabel: string;
  summary: string;
  percent: number;
  tab: "overview" | "analytics";
  onTab: (tab: "overview" | "analytics") => void;
  onFocus: () => void;
}) {
  const r = 22;
  const circle = 2 * Math.PI * r;
  return (
    <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
      <div className="flex items-center gap-4 min-w-0">
        <div className="relative w-14 h-14 shrink-0" title={`${percent}% of today done`}>
          <svg viewBox="0 0 52 52" className="w-full h-full -rotate-90">
            <circle cx="26" cy="26" r={r} fill="none" strokeWidth="5" className="stroke-muted" />
            <circle
              cx="26"
              cy="26"
              r={r}
              fill="none"
              strokeWidth="5"
              strokeLinecap="round"
              className="stroke-primary transition-all duration-500"
              strokeDasharray={circle}
              strokeDashoffset={circle * (1 - percent / 100)}
            />
          </svg>
          <span className="absolute inset-0 flex items-center justify-center text-xs font-bold text-foreground">{percent}%</span>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{dateLabel}</p>
          <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground leading-tight truncate">
            {greeting(new Date().getHours())}, {name}
          </h1>
          <p className="text-sm text-muted-foreground">{summary}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <SegmentedTabs
          className="flex-1 md:flex-none [&>button]:flex-1 md:[&>button]:flex-none [&>button]:justify-center"
          value={tab}
          onChange={onTab}
          options={[
            { value: "overview", label: "Today", icon: <LayoutDashboard className="w-3.5 h-3.5" /> },
            { value: "analytics", label: "Insights", icon: <BarChart3 className="w-3.5 h-3.5" /> },
          ]}
        />
        <Button onClick={onFocus} aria-label="Start focus" className="h-9 rounded-xl px-3 sm:px-4 text-xs font-semibold gap-1.5 shrink-0">
          <Play className="w-3.5 h-3.5 fill-current" />
          <span className="hidden sm:inline">Focus</span>
        </Button>
      </div>
    </div>
  );
}
