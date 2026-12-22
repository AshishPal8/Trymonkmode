"use client";

import React, { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Crown, LineChart, Table2 } from "lucide-react";
import type { Insights } from "@/lib/types";
import { analyticsApi } from "@/lib/api";
import { useBillingStore } from "@/stores/billingStore";
import { Button } from "@/components/ui/button";
import { BarChart } from "@/components/charts/BarChart";

const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h${min % 60 ? ` ${min % 60}m` : ""}` : `${min}m`);
const monthShort = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-IN", { month: "short" });
const monthLong = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-IN", { month: "short", year: "numeric" });
const hourLabel = (h: number) => (h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`);

function Tile({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="p-3 rounded-xl border border-border bg-muted/30 min-w-0">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      <p className="text-lg font-bold text-foreground tabular-nums truncate">{value}</p>
      {children}
    </div>
  );
}

/** Analytics → 12-month insights (Pro). Free users see what it offers and an upgrade button. */
export function InsightsCard() {
  const [data, setData] = useState<Insights | null>(null);
  const [showTable, setShowTable] = useState(false);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  useEffect(() => {
    analyticsApi
      .getInsights()
      .then((res) => setData(res.data.data))
      .catch(() => {});
  }, []);

  if (!data) return null;

  if (data.locked) {
    return (
      <section className="p-5 rounded-3xl ios-card border border-border space-y-3">
        <h2 className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <LineChart className="w-4 h-4 text-primary" /> Long-term insights
          <span className="ml-1 text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary">PRO</span>
        </h2>
        <p className="text-xs text-muted-foreground">
          See your last 12 months: focus hours by month, which days and hours you work best, where your focus goes by tag, and
          month-over-month changes. Plus your full focus history.
        </p>
        <Button onClick={() => openUpgrade("Long-term insights and full history are part of Monk Pro.")}>
          <Crown /> Unlock with Pro
        </Button>
      </section>
    );
  }

  const { months, thisMonth, lastMonth, bestMonth, byTag, byWeekday, byHour, allTime } = data;
  const delta = thisMonth.focusMinutes - lastMonth.focusMinutes;
  const empty = allTime.sessions === 0;

  return (
    <section className="p-4 sm:p-5 rounded-3xl ios-card border border-border space-y-5" aria-labelledby="insights-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="insights-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <LineChart className="w-4 h-4 text-primary" /> Long-term insights
        </h2>
        <Button size="sm" variant="outline" onClick={() => setShowTable(!showTable)} aria-pressed={showTable}>
          <Table2 /> {showTable ? "Charts" : "Table"}
        </Button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Tile label="All-time focus" value={hm(allTime.focusMinutes)}>
          <p className="text-[11px] text-muted-foreground">{allTime.sessions} sessions</p>
        </Tile>
        <Tile label={`Focus in ${monthShort(thisMonth.month)} so far`} value={hm(thisMonth.focusMinutes)}>
          {delta === 0 ? (
            <p className="text-[11px] text-muted-foreground">Same as {monthShort(lastMonth.month)}</p>
          ) : (
            <p className={`text-[11px] font-semibold inline-flex items-center gap-0.5 ${delta > 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
              {delta > 0 ? <ArrowUpRight className="w-3 h-3" aria-hidden /> : <ArrowDownRight className="w-3 h-3" aria-hidden />}
              {delta > 0 ? "+" : "−"}
              {hm(Math.abs(delta))} <span className="font-normal text-muted-foreground">vs {monthShort(lastMonth.month)}</span>
            </p>
          )}
        </Tile>
        <Tile label="Best month" value={bestMonth ? monthLong(bestMonth.month) : "—"}>
          {bestMonth && <p className="text-[11px] text-muted-foreground">{hm(bestMonth.focusMinutes)} focused</p>}
        </Tile>
        <Tile label={`Tasks done in ${monthShort(thisMonth.month)} so far`} value={String(thisMonth.tasksDone)}>
          <p className="text-[11px] text-muted-foreground">{lastMonth.tasksDone} in {monthShort(lastMonth.month)}</p>
        </Tile>
      </div>

      {empty ? (
        <p className="text-xs text-muted-foreground">Finish a few focus sessions and your trends will show up here.</p>
      ) : showTable ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] text-xs">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground">
                <th className="py-1.5 pr-3 font-bold">Month</th>
                <th className="py-1.5 pr-3 font-bold">Focus</th>
                <th className="py-1.5 pr-3 font-bold">Sessions</th>
                <th className="py-1.5 pr-3 font-bold">Tasks done</th>
                <th className="py-1.5 pr-3 font-bold">Habit check-ins</th>
                <th className="py-1.5 font-bold">Journal entries</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums text-foreground">
              {[...months].reverse().map((m) => (
                <tr key={m.month}>
                  <td className="py-1.5 pr-3">{monthLong(m.month)}</td>
                  <td className="py-1.5 pr-3">{hm(m.focusMinutes)}</td>
                  <td className="py-1.5 pr-3">{m.sessions}</td>
                  <td className="py-1.5 pr-3">{m.tasksDone}</td>
                  <td className="py-1.5 pr-3">{m.habitChecks}</td>
                  <td className="py-1.5">{m.journalEntries}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <p className="text-xs font-semibold text-foreground">Focus hours by month</p>
            <BarChart
              title="Focus time by month, last 12 months"
              height={130}
              highlightKey={thisMonth.month}
              data={months.map((m) => ({ key: m.month, label: monthShort(m.month), value: m.focusMinutes, tooltip: `${monthLong(m.month)} · ${hm(m.focusMinutes)} · ${m.tasksDone} tasks` }))}
            />
          </div>

          <div className="grid md:grid-cols-2 gap-5">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">By day of the week</p>
              <BarChart
                title="Focus time by day of the week, last 12 months"
                height={90}
                data={byWeekday.map((d) => ({ key: d.day, label: d.day, value: d.minutes, tooltip: `${d.day} · ${hm(d.minutes)}` }))}
              />
            </div>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">By time of day</p>
              <BarChart
                title="Focus time by hour of the day, last 12 months"
                height={90}
                data={byHour.map((h) => ({ key: String(h.hour), label: h.hour % 6 === 0 ? hourLabel(h.hour) : "", value: h.minutes, tooltip: `${hourLabel(h.hour)}–${hourLabel((h.hour + 1) % 24)} · ${hm(h.minutes)}` }))}
              />
            </div>
          </div>

          {byTag.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-foreground">Where your focus goes</p>
              <ul className="space-y-1.5">
                {byTag.map((t) => (
                  <li key={t.tag} className="grid grid-cols-[minmax(0,8rem)_1fr_auto] items-center gap-2 text-xs">
                    <span className="truncate text-foreground">{t.tag}</span>
                    <span className="h-2 rounded-full bg-muted overflow-hidden" aria-hidden>
                      <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, t.pct)}%` }} />
                    </span>
                    <span className="tabular-nums text-muted-foreground whitespace-nowrap text-right">
                      {hm(t.minutes)} · {t.pct}%
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}
    </section>
  );
}
