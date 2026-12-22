"use client";

import React, { useEffect, useState } from "react";
import { Loader2, Lock, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import type { FinanceSummaryData } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { AskAi } from "@/components/ai/AskAi";

const thisMonth = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const lastMonth = () => {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};
const monthName = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-IN", { month: "long", year: "numeric" });

function Tile({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="p-3 rounded-xl border border-border bg-muted/30 min-w-0">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      <p className="text-lg font-bold text-foreground tabular-nums truncate">{value}</p>
      {note && <p className="text-[11px] text-muted-foreground">{note}</p>}
    </div>
  );
}

/** Finance → "AI summary". Descriptive only; reads money data only after the user allows it. */
export function FinanceSummaryModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [which, setWhich] = useState<"this" | "last">("this");
  const [data, setData] = useState<FinanceSummaryData | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const month = which === "this" ? thisMonth() : lastMonth();

  useEffect(() => {
    if (!isOpen) return;
    loadMe(true);
    aiApi
      .financeSummary(month)
      .then((res) => setData(res.data.data))
      .catch((err) => toast.error(apiErrorMessage(err, "Couldn't load your month.")));
  }, [isOpen, month, loadMe]);

  if (!isOpen) return null;

  const cost = featureCost(me, "finance_summary");
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;
  const n = data?.numbers;
  const summary = data?.summary ?? null;

  const setConsent = async (value: boolean) => {
    setSavingConsent(true);
    try {
      await aiApi.setConsent({ finance: value });
      setData(data ? { ...data, consent: value, summary: value ? data.summary : null } : data);
      loadMe(true);
      toast.success(value ? "AI can now read your money totals." : "Turned off. AI money summaries were deleted.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save that."));
    } finally {
      setSavingConsent(false);
    }
  };

  const generate = async () => {
    setBusy(true);
    try {
      const res = await aiApi.generateFinanceSummary(month);
      setData(res.data.data);
      if (res.data.data.credits) setCredits(res.data.data.credits);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't summarise right now. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const spendChange = n && n.lastMonth.expense > 0 ? Math.round(((n.expense - n.lastMonth.expense) / n.lastMonth.expense) * 100) : null;

  return (
    <Modal isOpen onClose={() => !busy && onClose()} title="Money summary" description="Where your money went, in plain words." icon={<Sparkles className="w-4 h-4" />} maxWidth="lg">
      {!data || !n ? (
        <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>
      ) : (
        <div className="space-y-3 pt-1">
          <SegmentedTabs
            value={which}
            onChange={setWhich}
            size="sm"
            options={[
              { value: "this", label: "This month" },
              { value: "last", label: "Last month" },
            ]}
          />

          <div className="grid grid-cols-3 gap-2">
            <Tile label="Spent" value={formatCurrency(n.expense)} note={spendChange === null ? undefined : `${spendChange >= 0 ? "+" : "−"}${Math.abs(spendChange)}% vs ${monthName(n.lastMonth.month).split(" ")[0]}`} />
            <Tile label="Income" value={formatCurrency(n.income)} />
            <Tile label="Saved" value={formatCurrency(n.net)} note={n.savingsRatePct === null ? undefined : `${n.savingsRatePct}% of income`} />
          </div>
          <p className="text-[11px] text-muted-foreground">
            {monthName(n.month)}
            {n.isCurrentMonth && ` · first ${n.daysCounted} days`} · {n.transactions} transactions · {formatCurrency(n.dailyAvgSpend)}/day
            {n.categories[0] && ` · most on ${n.categories[0].category} (${n.categories[0].pct}%)`}
          </p>

          {!data.consent ? (
            <div className="space-y-3">
              <div className="flex items-start gap-3 p-3 rounded-xl border border-border bg-muted/30">
                <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
                <div className="text-xs text-muted-foreground space-y-1.5">
                  <p className="text-sm font-semibold text-foreground">Want a plain-words summary from AI?</p>
                  <p>
                    If you allow it, only these totals, your categories, the 10 biggest expenses and repeating costs are sent to our AI provider
                    (Google Gemini) when you press Summarise. Not every transaction.
                  </p>
                  <p>It describes your spending and suggests small habits. It never gives investment or loan advice. Switch off any time; summaries are deleted.</p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button onClick={() => setConsent(true)} disabled={savingConsent}>
                  {savingConsent && <Loader2 className="animate-spin" />} Allow AI to read my money
                </Button>
              </div>
            </div>
          ) : (
            <>
              {summary ? (
                <div className="space-y-3 max-h-[42vh] overflow-y-auto pr-1">
                  <div>
                    <p className="text-sm font-semibold text-foreground">{summary.headline}</p>
                    <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{summary.summary}</p>
                  </div>
                  {summary.observations.length > 0 && (
                    <ul className="space-y-1 text-xs text-foreground">
                      {summary.observations.map((o, i) => (
                        <li key={i}>• {o}</li>
                      ))}
                    </ul>
                  )}
                  {summary.ideas.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Small ideas</p>
                      {summary.ideas.map((idea, i) => (
                        <div key={i} className="p-2.5 rounded-xl border border-primary/20 bg-primary/5">
                          <p className="text-xs font-semibold text-foreground">{idea.title}</p>
                          <p className="text-[11px] text-muted-foreground">{idea.why}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="text-[10px] text-muted-foreground">Numbers come from your own entries. This is a description of your spending, not financial advice.</p>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  {n.transactions < 3 ? "Add at least 3 transactions in this month, then ask for a summary." : "Get a short summary: where money went, what changed, and 2–3 small spending ideas."}
                </p>
              )}

              <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
                <button
                  type="button"
                  onClick={() => setConsent(false)}
                  disabled={savingConsent}
                  className="text-[11px] text-muted-foreground hover:text-rose-500 hover:underline underline-offset-2 cursor-pointer"
                >
                  Stop AI access & delete summaries
                </button>
                {notEnough ? (
                  <Button onClick={() => credits?.isTrial && openUpgrade("You've used your free AI credits. Upgrade for 300 every month.")} disabled={!credits?.isTrial}>
                    <Lock /> {credits?.isTrial ? "Upgrade for summaries" : "Out of credits"}
                  </Button>
                ) : (
                  <Button onClick={generate} disabled={busy || n.transactions < 3 || cost?.enabled === false} variant={summary ? "outline" : "default"}>
                    {busy ? <Loader2 className="animate-spin" /> : summary ? <RefreshCw /> : <Sparkles />}
                    {busy ? "Summarising…" : summary ? "Summarise again" : "Summarise"}
                    {cost && !busy && <span className="font-normal opacity-70">· {cost.credits} cr</span>}
                  </Button>
                )}
              </div>

              <AskAi
                topic="finance"
                placeholder="Ask about your money… e.g. where can I save ₹2,000?"
                suggestions={["Where am I overspending?", "How can I save more this month?", "Is my spending OK for my income?"]}
              />
            </>
          )}
        </div>
      )}
    </Modal>
  );
}
