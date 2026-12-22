"use client";

import React, { useEffect, useState } from "react";
import { Crown, TrendingUp } from "lucide-react";
import type { LevelJourney } from "@/lib/types";
import { analyticsApi } from "@/lib/api";
import { useBillingStore } from "@/stores/billingStore";
import { Button } from "@/components/ui/button";
import { BarChart } from "@/components/charts/BarChart";

const monthShort = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-IN", { month: "short" });
const monthLong = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const num = (n: number) => n.toLocaleString("en-IN");

/** Analytics → XP earned per month, level over time and how many days you showed up (Pro). */
export function LevelJourneyCard() {
  const [data, setData] = useState<LevelJourney | { locked: true } | null>(null);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  useEffect(() => {
    analyticsApi
      .getLevels()
      .then((res) => setData(res.data.data))
      .catch(() => {});
  }, []);

  if (!data) return null;
  if (data.locked) {
    return (
      <section className="p-5 rounded-3xl ios-card border border-border space-y-3">
        <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-primary" /> Level journey
          <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary">PRO</span>
        </h2>
        <p className="text-xs text-muted-foreground">See how much XP you earned each month, how your level grew and how many days you showed up.</p>
        <Button onClick={() => openUpgrade("XP and level trends are part of Monk Pro.")}>
          <Crown /> Unlock with Pro
        </Button>
      </section>
    );
  }

  const d = data;
  const span = Math.max(1, d.nextLevelXp - d.levelStartXp);
  const pct = Math.min(100, Math.round(((d.totalXp - d.levelStartXp) / span) * 100));
  const thisMonth = d.months[d.months.length - 1];

  return (
    <section className="p-5 rounded-3xl ios-card border border-border space-y-4" aria-labelledby="level-journey-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="level-journey-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <TrendingUp className="w-4 h-4 text-primary" /> Level journey
        </h2>
        <span className="text-[11px] text-muted-foreground">{num(d.totalXp)} XP all time</span>
      </div>

      <div className="space-y-1">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-bold text-foreground">Level {d.level}</span>
          <span className="text-muted-foreground tabular-nums">
            {num(d.nextLevelXp - d.totalXp)} XP to level {d.level + 1}
          </span>
        </div>
        <div className="h-2 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={`Progress to level ${d.level + 1}`}>
          <div className="h-full rounded-full bg-primary" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="p-2.5 rounded-xl bg-muted/40">
          <p className="text-[10px] text-muted-foreground">XP this month</p>
          <p className="text-sm font-bold text-foreground tabular-nums">{num(thisMonth?.xp ?? 0)}</p>
        </div>
        <div className="p-2.5 rounded-xl bg-muted/40">
          <p className="text-[10px] text-muted-foreground">Days active this month</p>
          <p className="text-sm font-bold text-foreground tabular-nums">
            {thisMonth?.activeDays ?? 0} <span className="text-[10px] font-semibold text-muted-foreground">· {d.consistencyThisMonthPct}%</span>
          </p>
        </div>
        <div className="p-2.5 rounded-xl bg-muted/40">
          <p className="text-[10px] text-muted-foreground">Levels in 12 months</p>
          <p className="text-sm font-bold text-foreground tabular-nums">+{Math.max(0, d.levelsGainedThisYear)}</p>
        </div>
        <div className="p-2.5 rounded-xl bg-muted/40">
          <p className="text-[10px] text-muted-foreground">Best month</p>
          <p className="text-sm font-bold text-foreground truncate">{d.bestMonth ? `${monthShort(d.bestMonth.month)} · ${num(d.bestMonth.xp)}` : "—"}</p>
        </div>
      </div>

      <BarChart
        title="XP earned per month, last 12 months"
        height={110}
        highlightKey={thisMonth?.month}
        data={d.months.map((m) => ({ key: m.month, label: monthShort(m.month), value: m.xp, tooltip: `${monthLong(m.month)} · ${num(m.xp)} XP · ${m.activeDays} active days · ended at level ${m.levelAtEnd}` }))}
      />
      <p className="text-[10px] text-muted-foreground">Worked out from finished tasks, focus minutes, habit check-ins and journal entries.</p>
    </section>
  );
}
