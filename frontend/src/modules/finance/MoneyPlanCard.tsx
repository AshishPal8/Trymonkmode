"use client";

import React, { useCallback, useEffect, useState } from "react";
import { AlertTriangle, Crown, PiggyBank, Plus, Trash2, Wallet } from "lucide-react";
import type { MoneyPlan } from "@/lib/types";
import { apiErrorMessage, moneyApi } from "@/lib/api";
import { formatCurrency, formatDatePretty } from "@/lib/utils";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const STATUS = {
  ok: { bar: "bg-primary", text: "On track" },
  at_risk: { bar: "bg-amber-500", text: "Heading over" },
  over: { bar: "bg-rose-500", text: "Over budget" },
} as const;

/** Finance → monthly budgets per category and savings goals (Pro). */
export function MoneyPlanCard({ refreshKey }: { refreshKey: number }) {
  const [plan, setPlan] = useState<MoneyPlan | { locked: true } | null>(null);
  const [newCat, setNewCat] = useState("");
  const [newLimit, setNewLimit] = useState("");
  const [goalName, setGoalName] = useState("");
  const [goalTarget, setGoalTarget] = useState("");
  const [goalEmoji, setGoalEmoji] = useState("🎯");
  const [adding, setAdding] = useState<Record<number, string>>({});
  const [showGoalForm, setShowGoalForm] = useState(false);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  const load = useCallback(() => {
    moneyApi
      .plan()
      .then((res) => setPlan(res.data.data))
      .catch(() => {});
  }, []);
  useEffect(load, [load, refreshKey]);

  if (!plan) return null;

  if (plan.locked) {
    return (
      <section className="p-5 rounded-3xl ios-card border border-border space-y-2">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <Wallet className="w-4 h-4 text-primary" /> Budgets & savings goals
          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary">PRO</span>
        </h3>
        <p className="text-xs text-muted-foreground">
          Set a monthly limit per category and see if you&apos;re heading over before it happens. Save towards things you want with a
          clear &quot;save this much a month&quot; plan.
        </p>
        <Button size="sm" onClick={() => openUpgrade("Budgets and savings goals are part of Monk Pro.")}>
          <Crown /> Unlock with Pro
        </Button>
      </section>
    );
  }

  const act = async (fn: () => Promise<unknown>, fail: string) => {
    try {
      await fn();
      load();
    } catch (err) {
      toast.error(apiErrorMessage(err, fail));
    }
  };

  const addBudget = () => {
    const limit = Number(newLimit);
    if (!newCat.trim() || !(limit > 0)) return toast.error("Pick a category and a monthly limit.");
    act(() => moneyApi.setBudget(newCat.trim(), limit), "Couldn't save the budget.");
    setNewCat("");
    setNewLimit("");
  };

  const addGoal = () => {
    const target = Number(goalTarget);
    if (!goalName.trim() || !(target > 0)) return toast.error("Add a name and a target amount.");
    act(() => moneyApi.addSavings({ name: goalName.trim(), emoji: goalEmoji || "🎯", target }), "Couldn't add the goal.");
    setGoalName("");
    setGoalTarget("");
    setShowGoalForm(false);
  };

  const unbudgeted = plan.categories.filter((c) => !plan.budgets.some((b) => b.category === c));

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      {/* Budgets */}
      <section className="p-5 rounded-3xl ios-card border border-border space-y-3" aria-labelledby="budgets-title">
        <div className="flex items-center justify-between">
          <h3 id="budgets-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Wallet className="w-4 h-4 text-primary" /> Budgets
          </h3>
          <span className="text-[11px] text-muted-foreground">
            Day {plan.dayOfMonth} of {plan.daysInMonth}
          </span>
        </div>
        {plan.budgets.length === 0 ? (
          <p className="text-xs text-muted-foreground">No budgets yet. Add one for a category you spend on.</p>
        ) : (
          <ul className="space-y-3">
            {plan.budgets.map((b) => (
              <li key={b.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-foreground">{b.category}</span>
                  <span className="text-muted-foreground tabular-nums">
                    {formatCurrency(b.spent)} / {formatCurrency(b.monthlyLimit)}
                    <button type="button" onClick={() => act(() => moneyApi.removeBudget(b.category), "Couldn't remove.")} className="ml-2 align-middle text-muted-foreground hover:text-rose-500 cursor-pointer" aria-label={`Remove ${b.category} budget`}>
                      <Trash2 className="inline w-3 h-3" />
                    </button>
                  </span>
                </div>
                <div className="h-2 rounded-full bg-muted overflow-hidden" aria-hidden>
                  <div className={`h-full rounded-full ${STATUS[b.status].bar}`} style={{ width: `${Math.min(100, b.pct)}%` }} />
                </div>
                <p className={`text-[11px] ${b.status === "ok" ? "text-muted-foreground" : b.status === "over" ? "text-rose-600 dark:text-rose-400" : "text-amber-600 dark:text-amber-400"}`}>
                  {b.status !== "ok" && <AlertTriangle className="inline w-3 h-3 mr-0.5 -mt-0.5" aria-hidden />}
                  {STATUS[b.status].text} ·{" "}
                  {b.left >= 0 ? `${formatCurrency(b.left)} left` : `${formatCurrency(-b.left)} over`}
                  {b.status === "at_risk" && ` · on pace for ${formatCurrency(b.projected)}`}
                </p>
              </li>
            ))}
          </ul>
        )}
        <div className="flex gap-2 pt-1">
          <Input list="budget-cats" value={newCat} onChange={(e) => setNewCat(e.target.value)} placeholder="Category" maxLength={50} />
          <datalist id="budget-cats">
            {unbudgeted.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
          <Input type="number" min={1} value={newLimit} onChange={(e) => setNewLimit(e.target.value)} placeholder="₹ / month" className="w-28" />
          <Button size="sm" onClick={addBudget} className="shrink-0 h-auto">
            <Plus /> Add
          </Button>
        </div>
      </section>

      {/* Savings goals */}
      <section className="p-5 rounded-3xl ios-card border border-border space-y-3" aria-labelledby="savings-title">
        <div className="flex items-center justify-between">
          <h3 id="savings-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <PiggyBank className="w-4 h-4 text-primary" /> Savings goals
          </h3>
          <Button size="sm" variant="outline" onClick={() => setShowGoalForm(!showGoalForm)}>
            <Plus /> New
          </Button>
        </div>
        {showGoalForm && (
          <div className="flex gap-2">
            <Input value={goalEmoji} onChange={(e) => setGoalEmoji(e.target.value)} className="w-12 text-center" maxLength={4} aria-label="Emoji" />
            <Input value={goalName} onChange={(e) => setGoalName(e.target.value)} placeholder="e.g. New laptop" maxLength={80} />
            <Input type="number" min={1} value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} placeholder="₹ target" className="w-28" />
            <Button size="sm" onClick={addGoal} className="shrink-0 h-auto">
              Save
            </Button>
          </div>
        )}
        {plan.savings.length === 0 && !showGoalForm ? (
          <p className="text-xs text-muted-foreground">Saving up for something? Add it here and track every rupee.</p>
        ) : (
          <ul className="space-y-3">
            {plan.savings.map((g) => (
              <li key={g.id} className="p-3 rounded-xl bg-muted/40 space-y-1.5">
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-base" aria-hidden>{g.emoji}</span>
                  <span className="font-semibold text-foreground flex-1 truncate">{g.name}</span>
                  <span className="tabular-nums text-muted-foreground">
                    {formatCurrency(g.saved)} / {formatCurrency(g.target)}
                  </span>
                  <button type="button" onClick={() => act(() => moneyApi.removeSavings(g.id), "Couldn't delete.")} className="text-muted-foreground hover:text-rose-500 cursor-pointer" aria-label={`Delete ${g.name}`}>
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
                <div className="h-2 rounded-full bg-background overflow-hidden" aria-hidden>
                  <div className="h-full rounded-full bg-primary" style={{ width: `${g.pct}%` }} />
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] text-muted-foreground">
                    {g.pct >= 100 ? "Done! 🎉" : g.perMonthNeeded ? `Save ${formatCurrency(g.perMonthNeeded)}/month to hit it by ${formatDatePretty(g.deadline!)}` : `${g.pct}% there`}
                  </p>
                  <span className="flex items-center gap-1">
                    <Input
                      type="number"
                      value={adding[g.id] ?? ""}
                      onChange={(e) => setAdding({ ...adding, [g.id]: e.target.value })}
                      placeholder="₹"
                      className="w-20 h-7 py-0 text-xs"
                      aria-label={`Amount to add to ${g.name}`}
                    />
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const amt = Number(adding[g.id]);
                        if (!amt) return;
                        act(() => moneyApi.updateSavings(g.id, { addAmount: amt }), "Couldn't update.");
                        setAdding({ ...adding, [g.id]: "" });
                      }}
                    >
                      Add
                    </Button>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
