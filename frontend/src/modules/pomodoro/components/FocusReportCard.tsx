"use client";

import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Crown, FileBarChart } from "lucide-react";
import type { FocusReport } from "@/lib/types";
import { focusApi } from "@/lib/api";
import { useBillingStore } from "@/stores/billingStore";
import { useFocusStore } from "@/stores/focusStore";
import { Button } from "@/components/ui/button";
import { BarChart } from "@/components/charts/BarChart";

const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ""}` : `${min}m`);
const pretty = (ymd: string) => new Date(`${ymd}T12:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const hourLabel = (h: number) => new Date(2000, 0, 1, h).toLocaleTimeString([], { hour: "numeric" });

function Delta({ now, before, unit }: { now: number; before: number; unit: (n: number) => string }) {
  if (!before && !now) return null;
  if (!before) return <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400">new</span>;
  const pct = Math.round(((now - before) / before) * 100);
  const up = pct >= 0;
  return (
    <span className={`text-[10px] font-semibold ${up ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`} title={`Last week: ${unit(before)}`}>
      {up ? "▲" : "▼"} {Math.abs(pct)}%
    </span>
  );
}

/** Focus Timer → a week-by-week focus report with last-week comparison (Pro). */
export function FocusReportCard() {
  const [weeksAgo, setWeeksAgo] = useState(0);
  const [data, setData] = useState<FocusReport | { locked: true } | null>(null);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const sessionCount = useFocusStore((s) => s.focusSessions.length);

  useEffect(() => {
    focusApi
      .report(weeksAgo)
      .then((res) => setData(res.data.data))
      .catch(() => {});
  }, [weeksAgo, sessionCount]);

  if (!data) return null;
  if (data.locked) {
    return (
      <section className="p-5 rounded-3xl ios-card border border-border space-y-2">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <FileBarChart className="w-4 h-4 text-primary" /> Weekly focus report
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary">PRO</span>
        </h3>
        <p className="text-xs text-muted-foreground">Every week: total focus vs last week, your best hour, how often you got distracted and where your time went.</p>
        <Button size="sm" onClick={() => openUpgrade("Weekly focus reports are part of Monk Pro.")}>
          <Crown /> Unlock with Pro
        </Button>
      </section>
    );
  }

  const r = data;
  const stats: { label: string; value: string; extra?: React.ReactNode }[] = [
    { label: "Focused", value: hm(r.totalMinutes), extra: <Delta now={r.totalMinutes} before={r.prevTotalMinutes} unit={hm} /> },
    { label: "Sessions", value: String(r.sessions), extra: <Delta now={r.sessions} before={r.prevSessions} unit={String} /> },
    { label: "Avg session", value: hm(r.avgSessionMinutes) },
    { label: "Longest", value: hm(r.longestSessionMinutes) },
    { label: "Focus days", value: `${r.focusDays}/7` },
    { label: "Best hour", value: r.bestHour === null ? "—" : hourLabel(r.bestHour) },
  ];

  return (
    <section className="p-5 rounded-3xl ios-card border border-border space-y-4" aria-labelledby="focus-report-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="focus-report-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <FileBarChart className="w-4 h-4 text-primary" /> Weekly focus report
        </h3>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setWeeksAgo(Math.min(12, weeksAgo + 1))} disabled={weeksAgo >= 12} className="p-1 rounded-lg text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer" aria-label="Previous week">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="text-[11px] font-semibold text-muted-foreground tabular-nums min-w-[7.5rem] text-center">
            {r.isThisWeek ? "This week" : `${pretty(r.weekStart)} – ${pretty(r.weekEnd)}`}
          </span>
          <button type="button" onClick={() => setWeeksAgo(Math.max(0, weeksAgo - 1))} disabled={weeksAgo === 0} className="p-1 rounded-lg text-muted-foreground hover:text-foreground disabled:opacity-30 cursor-pointer" aria-label="Next week">
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {r.sessions === 0 ? (
        <p className="text-xs text-muted-foreground py-4 text-center">No focus sessions {r.isThisWeek ? "yet this week" : "that week"}.</p>
      ) : (
        <>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {stats.map((s) => (
              <div key={s.label} className="p-2.5 rounded-xl bg-muted/40">
                <p className="text-[10px] text-muted-foreground">{s.label}</p>
                <p className="text-sm font-bold text-foreground tabular-nums">{s.value}</p>
                {s.extra}
              </div>
            ))}
          </div>

          <BarChart
            title="Focus minutes per day"
            height={100}
            data={r.days.map((d) => ({ key: d.date, label: d.day, value: d.minutes, tooltip: `${d.day} ${pretty(d.date)} · ${hm(d.minutes)} · ${d.sessions} ${d.sessions === 1 ? "session" : "sessions"}` }))}
          />

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-muted-foreground">Where the time went</p>
              <ul className="space-y-1.5">
                {r.byTag.map((t) => (
                  <li key={t.tag} className="grid grid-cols-[minmax(0,6rem)_1fr_auto] items-center gap-2 text-xs">
                    <span className="truncate text-foreground">{t.tag}</span>
                    <span className="h-2 rounded-full bg-muted overflow-hidden" aria-hidden>
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, t.pct)}%` }} />
                    </span>
                    <span className="tabular-nums text-muted-foreground whitespace-nowrap">
                      {hm(t.minutes)} · {t.pct}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-1.5 text-xs">
              <p className="text-[11px] font-semibold text-muted-foreground">Quality</p>
              <p className="text-foreground">
                {r.completionPct === null ? "No Pomodoros this week." : (
                  <>
                    <span className="font-bold">{r.completionPct}%</span> of Pomodoros ran the full time.
                  </>
                )}
              </p>
              <p className="text-foreground">
                {r.distractions.notes === 0 ? (
                  "No distractions written down. 🧘"
                ) : (
                  <>
                    <span className="font-bold">{r.distractions.notes}</span> {r.distractions.notes === 1 ? "distraction" : "distractions"} noted in {r.distractions.pctOfSessions}% of sessions.
                  </>
                )}
              </p>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
