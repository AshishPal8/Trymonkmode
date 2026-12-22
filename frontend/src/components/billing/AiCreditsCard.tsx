"use client";

import React, { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { MyAi } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { formatDatePretty } from "@/lib/utils";
import { toast } from "@/components/ui/toast";
import { Switch } from "@/components/ui/switch";

/** Profile → Plan: AI credits left, and what personal data AI may read. */
export function AiCreditsCard() {
  const [ai, setAi] = useState<MyAi | null>(null);
  const [saving, setSaving] = useState<"journal" | "finance" | null>(null);

  useEffect(() => {
    aiApi
      .me()
      .then((res) => setAi(res.data.data))
      .catch(() => {});
  }, []);

  if (!ai) return null;
  const { credits } = ai;
  const pct = credits.allowance ? Math.min(100, Math.round((credits.remaining / credits.allowance) * 100)) : 0;

  const setConsent = async (key: "journal" | "finance", value: boolean) => {
    setSaving(key);
    try {
      const res = await aiApi.setConsent({ [key]: value });
      setAi({ ...ai, consent: res.data.data });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save that."));
    } finally {
      setSaving(null);
    }
  };

  return (
    <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" />
          <p className="text-sm font-bold text-foreground">AI credits</p>
        </div>
        <p className="text-sm font-semibold text-foreground tabular-nums">
          {credits.remaining} <span className="text-muted-foreground font-normal">/ {credits.allowance} left</span>
        </p>
      </div>
      <div className="h-1.5 rounded-full bg-muted overflow-hidden" aria-hidden>
        <div className="h-full bg-primary rounded-full" style={{ width: `${pct}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">
        {!ai.available
          ? "AI features are switched off for a little while."
          : credits.isTrial
            ? "Free trial credits, given once. Monk Pro gets 300 every month."
            : credits.resetsAt
              ? `Resets on ${formatDatePretty(new Date(credits.resetsAt).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }))}.`
              : ""}
      </p>

      <div className="pt-2 border-t border-border space-y-2.5">
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">What AI may read</p>
        <p className="text-[11px] text-muted-foreground">
          Tasks, goals, habits and focus stats are used when you run an AI feature. Journal and money stay private
          unless you switch them on.
        </p>
        {(
          [
            ["journal", "Journal entries", "For journal summaries and reflections."],
            ["finance", "Money and expenses", "For spending summaries."],
          ] as const
        ).map(([key, title, hint]) => (
          <div key={key} className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm text-foreground">{title}</p>
              <p className="text-[11px] text-muted-foreground">{hint}</p>
            </div>
            <Switch
              checked={ai.consent[key]}
              disabled={saving === key}
              onChange={(v) => setConsent(key, v)}
              label={`Let AI read ${title.toLowerCase()}`}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
