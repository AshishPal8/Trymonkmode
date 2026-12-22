"use client";

import React, { useEffect, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Loader2, Lock, RefreshCw, Sparkles } from "lucide-react";
import type { WeeklyReportData } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { formatDatePretty } from "@/lib/utils";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

const short = (ymd: string) => formatDatePretty(ymd).replace(/,? \d{4}$/, "");
const hm = (min: number) => (min >= 60 ? `${Math.floor(min / 60)}h ${min % 60}m` : `${min}m`);

/** Signed change vs last week; up is good for all of these. Arrow + text, not color alone. */
function Delta({ now, prev, unit = "" }: { now: number | null; prev: number | null; unit?: string }) {
  if (now === null || prev === null) return <span className="text-[11px] text-muted-foreground">No data last week</span>;
  const diff = now - prev;
  if (diff === 0) return <span className="text-[11px] text-muted-foreground">Same as last week</span>;
  const up = diff > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={`text-[11px] font-semibold inline-flex items-center gap-0.5 ${up ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`}>
      <Icon className="w-3 h-3" aria-hidden />
      {up ? "+" : "−"}
      {Math.abs(diff)}
      {unit} <span className="font-normal text-muted-foreground">vs last week</span>
    </span>
  );
}

function Tile({ label, value, children }: { label: string; value: string; children?: React.ReactNode }) {
  return (
    <div className="p-3 rounded-xl border border-border bg-muted/30 space-y-0.5 min-w-0">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      <p className="text-xl font-bold text-foreground tabular-nums">{value}</p>
      {children}
    </div>
  );
}

/** Analytics → weekly review: real numbers for everyone, an AI write-up on request. */
export function WeeklyReportCard() {
  const [data, setData] = useState<WeeklyReportData | null>(null);
  const [busy, setBusy] = useState(false);
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  useEffect(() => {
    loadMe();
    aiApi
      .weeklyReport()
      .then((res) => setData(res.data.data))
      .catch(() => {});
  }, [loadMe]);

  if (!data) return null;
  const { stats, report } = data;
  const cost = featureCost(me, "weekly_report");
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;

  const generate = async () => {
    setBusy(true);
    try {
      const res = await aiApi.generateWeeklyReport();
      setData(res.data.data);
      if (res.data.data.credits) setCredits(res.data.data.credits);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't write the report. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const action = notEnough ? (
    <Button
      size="sm"
      variant="outline"
      onClick={() => credits?.isTrial && openUpgrade("You've used your free AI credits. Upgrade for 300 every month.")}
      disabled={!credits?.isTrial}
    >
      <Lock /> {credits?.isTrial ? "Upgrade for AI reports" : "Out of credits"}
    </Button>
  ) : (
    <Button size="sm" variant={report ? "outline" : "default"} onClick={generate} disabled={busy || cost?.enabled === false}>
      {busy ? <Loader2 className="animate-spin" /> : report ? <RefreshCw /> : <Sparkles />}
      {busy ? "Writing…" : report ? "Rewrite" : "Get AI review"}
      {cost && !busy && <span className="font-normal opacity-70">· {cost.credits} cr</span>}
    </Button>
  );

  return (
    <section className="p-4 sm:p-5 rounded-3xl ios-card border border-border space-y-4" aria-labelledby="weekly-review-title">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="weekly-review-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-primary" /> Your week
          </h2>
          <p className="text-[11px] text-muted-foreground">
            {short(stats.from)} – {short(stats.to)} · last 7 days
          </p>
        </div>
        {action}
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        <Tile label="Tasks done" value={String(stats.tasks.doneThisWeek)}>
          <Delta now={stats.tasks.doneThisWeek} prev={stats.tasks.donePrevWeek} />
        </Tile>
        <Tile label="Focus time" value={hm(stats.focus.minutes)}>
          <Delta now={stats.focus.minutes} prev={stats.focus.prevMinutes} unit="m" />
        </Tile>
        <Tile label="Habits kept" value={stats.habits.rate === null ? "—" : `${stats.habits.rate}%`}>
          {stats.habits.rate === null ? <span className="text-[11px] text-muted-foreground">No habits due</span> : <Delta now={stats.habits.rate} prev={stats.habits.prevRate} unit=" pts" />}
        </Tile>
        <Tile label="Planned tasks done" value={stats.tasks.completionRate === null ? "—" : `${stats.tasks.completionRate}%`}>
          <span className="text-[11px] text-muted-foreground">
            {stats.tasks.plannedDone} of {stats.tasks.planned}
            {stats.tasks.overdueOpen > 0 && ` · ${stats.tasks.overdueOpen} overdue`}
          </span>
        </Tile>
      </div>

      {report ? (
        <div className="space-y-3">
          <div>
            <p className="text-sm font-semibold text-foreground">{report.headline}</p>
            <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{report.summary}</p>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {report.wins.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">✅ Went well</p>
                <ul className="space-y-1 text-xs text-foreground">
                  {report.wins.map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              </div>
            )}
            {report.watchOuts.length > 0 && (
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">⚠️ Slipped</p>
                <ul className="space-y-1 text-xs text-foreground">
                  {report.watchOuts.map((w, i) => (
                    <li key={i}>• {w}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
          {report.suggestions.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">🎯 Try next week</p>
              <ul className="space-y-1.5">
                {report.suggestions.map((s, i) => (
                  <li key={i} className="p-2.5 rounded-xl border border-primary/20 bg-primary/5">
                    <p className="text-xs font-semibold text-foreground">{s.title}</p>
                    <p className="text-[11px] text-muted-foreground">{s.why}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <p className="text-[10px] text-muted-foreground">Numbers come from your own data. The write-up is by AI.</p>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">
          Get a short AI review of these numbers: what went well, what slipped, and 2–3 small changes for next week.
        </p>
      )}
    </section>
  );
}
