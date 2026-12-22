"use client";

import React, { useCallback, useEffect, useState } from "react";
import { BarChart3, Crown, Pause, Play, Plus, Repeat, Trash2 } from "lucide-react";
import type { RecurringMoney, SpendingReport } from "@/lib/types";
import { apiErrorMessage, moneyApi } from "@/lib/api";
import { formatCurrency } from "@/lib/utils";
import { useBillingStore } from "@/stores/billingStore";
import { useUIStore } from "@/stores/uiStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BarChart } from "@/components/charts/BarChart";

const ordinal = (n: number) => `${n}${n % 10 === 1 && n !== 11 ? "st" : n % 10 === 2 && n !== 12 ? "nd" : n % 10 === 3 && n !== 13 ? "rd" : "th"}`;
const monthShort = (ym: string) => new Date(`${ym}-01T12:00:00`).toLocaleDateString("en-IN", { month: "short" });

function Locked({ icon, title, text, reason }: { icon: React.ReactNode; title: string; text: string; reason: string }) {
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  return (
    <section className="p-5 rounded-3xl ios-card border border-border space-y-2">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
        {icon} {title}
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary">PRO</span>
      </h3>
      <p className="text-xs text-muted-foreground">{text}</p>
      <Button size="sm" onClick={() => openUpgrade(reason)}>
        <Crown /> Unlock with Pro
      </Button>
    </section>
  );
}

/** Finance → money that repeats every month (rent, subscriptions, salary). Pro. */
export function RecurringMoneyCard() {
  const [data, setData] = useState<RecurringMoney | { locked: true } | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [day, setDay] = useState("1");
  const [type, setType] = useState<"expense" | "income">("expense");
  const [category, setCategory] = useState("Subscriptions");
  const loadModuleData = useUIStore((s) => s.loadModuleData);

  const load = useCallback(() => {
    moneyApi
      .recurring()
      .then((res) => setData(res.data.data))
      .catch(() => {});
  }, []);
  useEffect(load, [load]);

  if (!data) return null;
  if (data.locked) {
    return (
      <Locked
        icon={<Repeat className="w-4 h-4 text-primary" />}
        title="Repeating money"
        text="Add rent, subscriptions or your salary once. They're logged for you every month, and you see what your subscriptions really cost."
        reason="Repeating expenses are part of Monk Pro."
      />
    );
  }

  const act = async (fn: () => Promise<unknown>, fail: string, reloadTx = false) => {
    try {
      await fn();
      load();
      if (reloadTx) loadModuleData("finance", true);
    } catch (err) {
      toast.error(apiErrorMessage(err, fail));
    }
  };

  const add = () => {
    const amt = Number(amount);
    const d = Number(day);
    if (!title.trim() || !(amt > 0) || !(d >= 1 && d <= 28)) return toast.error("Add a name, an amount and a day (1–28).");
    act(() => moneyApi.addRecurring({ title: title.trim(), amount: amt, type, category: category.trim() || "Bills", dayOfMonth: d }), "Couldn't add it.", true);
    setTitle("");
    setAmount("");
    setShowForm(false);
  };

  return (
    <section className="p-5 rounded-3xl ios-card border border-border space-y-3" aria-labelledby="recurring-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="recurring-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <Repeat className="w-4 h-4 text-primary" /> Repeating money
        </h3>
        <Button size="sm" variant="outline" onClick={() => setShowForm(!showForm)}>
          <Plus /> Add
        </Button>
      </div>
      {data.items.length > 0 && (
        <p className="text-xs text-muted-foreground">
          <span className="font-semibold text-foreground">{formatCurrency(data.monthlyOut)}</span> goes out every month
          {data.monthlyIn > 0 && (
            <>
              {" "}· <span className="font-semibold text-foreground">{formatCurrency(data.monthlyIn)}</span> comes in
            </>
          )}
          {" "}· {formatCurrency(data.monthlyOut * 12)} a year
        </p>
      )}
      {showForm && (
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 p-3 rounded-xl bg-muted/40">
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Netflix" maxLength={120} className="col-span-2" />
          <Input type="number" min={1} value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₹" />
          <Input type="number" min={1} max={28} value={day} onChange={(e) => setDay(e.target.value)} aria-label="Day of the month" title="Day of the month (1–28)" />
          <Input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="Category" maxLength={50} />
          <select value={type} onChange={(e) => setType(e.target.value as "expense" | "income")} className="bg-background border border-border rounded-xl px-2 text-xs text-foreground" aria-label="Type">
            <option value="expense">Expense</option>
            <option value="income">Income</option>
          </select>
          <Button size="sm" onClick={add} className="col-span-2 sm:col-span-6">
            Save · logged on the {ordinal(Number(day) || 1)} of every month
          </Button>
        </div>
      )}
      {data.items.length === 0 && !showForm ? (
        <p className="text-xs text-muted-foreground">Nothing yet. Add rent, Netflix, gym or your salary and stop typing them in every month.</p>
      ) : (
        <ul className="divide-y divide-border">
          {data.items.map((r) => (
            <li key={r.id} className={`flex items-center gap-2 py-2 text-xs ${r.active ? "" : "opacity-50"}`}>
              <span className="flex-1 min-w-0">
                <span className="block font-semibold text-foreground truncate">{r.title}</span>
                <span className="block text-[11px] text-muted-foreground">
                  {r.category} · every {ordinal(r.dayOfMonth)}
                  {!r.active && " · paused"}
                </span>
              </span>
              <span className={`tabular-nums font-semibold ${r.type === "income" ? "text-emerald-600 dark:text-emerald-400" : "text-foreground"}`}>
                {r.type === "income" ? "+" : "−"}
                {formatCurrency(r.amount)}
              </span>
              <button type="button" onClick={() => act(() => moneyApi.updateRecurring(r.id, { active: !r.active }), "Couldn't update.")} className="p-1 text-muted-foreground hover:text-foreground cursor-pointer" aria-label={r.active ? `Pause ${r.title}` : `Resume ${r.title}`}>
                {r.active ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              </button>
              <button type="button" onClick={() => act(() => moneyApi.removeRecurring(r.id), "Couldn't delete.")} className="p-1 text-muted-foreground hover:text-rose-500 cursor-pointer" aria-label={`Delete ${r.title}`}>
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Finance → 6 months of spending and where it went (Pro). */
export function SpendingReportCard({ refreshKey }: { refreshKey: number }) {
  const [data, setData] = useState<SpendingReport | { locked: true } | null>(null);
  const [pick, setPick] = useState<string | null>(null);

  useEffect(() => {
    moneyApi
      .report()
      .then((res) => setData(res.data.data))
      .catch(() => {});
  }, [refreshKey]);

  if (!data) return null;
  if (data.locked) {
    return (
      <Locked
        icon={<BarChart3 className="w-4 h-4 text-primary" />}
        title="Spending report"
        text="See 6 months of spending at a glance and exactly which categories your money goes to each month."
        reason="Spending reports are part of Monk Pro."
      />
    );
  }

  const months = data.months;
  const current = months.find((m) => m.month === pick) ?? months[months.length - 1];
  const total = current.expense;

  return (
    <section className="p-5 rounded-3xl ios-card border border-border space-y-4" aria-labelledby="report-title">
      <div className="flex items-center justify-between gap-2">
        <h3 id="report-title" className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4 text-primary" /> Spending report
        </h3>
        {data.avgMonthlySpend !== null && <span className="text-[11px] text-muted-foreground">Avg {formatCurrency(data.avgMonthlySpend)} / month</span>}
      </div>

      <BarChart
        title="Spending by month, last 6 months"
        height={110}
        highlightKey={current.month}
        data={months.map((m) => ({ key: m.month, label: monthShort(m.month), value: m.expense, tooltip: `${monthShort(m.month)} · spent ${formatCurrency(m.expense)}${m.income ? ` · earned ${formatCurrency(m.income)}` : ""}` }))}
      />

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Pick a month">
        {months.map((m) => (
          <button
            key={m.month}
            type="button"
            aria-pressed={m.month === current.month}
            onClick={() => setPick(m.month)}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${m.month === current.month ? "bg-primary text-primary-foreground border-transparent" : "border-border text-muted-foreground hover:text-foreground"}`}
          >
            {monthShort(m.month)}
          </button>
        ))}
      </div>

      {current.byCategory.length === 0 ? (
        <p className="text-xs text-muted-foreground">No spending in {monthShort(current.month)}.</p>
      ) : (
        <ul className="space-y-1.5">
          {current.byCategory.slice(0, 8).map((c) => {
            const pct = total ? Math.round((c.amount / total) * 100) : 0;
            return (
              <li key={c.category} className="grid grid-cols-[minmax(0,7rem)_1fr_auto] items-center gap-2 text-xs">
                <span className="truncate text-foreground">{c.category}</span>
                <span className="h-2 rounded-full bg-muted overflow-hidden" aria-hidden>
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${Math.max(2, pct)}%` }} />
                </span>
                <span className="tabular-nums text-muted-foreground whitespace-nowrap">
                  {formatCurrency(c.amount)} · {pct}%
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
