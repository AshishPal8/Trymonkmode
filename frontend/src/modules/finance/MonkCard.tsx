"use client";

import React from "react";
import { ArrowDownLeft, ArrowUpRight, Nfc } from "lucide-react";
import { formatCurrency } from "@/lib/utils";

interface MonkCardProps {
  /** e.g. "December 2026", "2026", "All time". */
  periodLabel: string;
  /** Short date for the "valid thru" spot, e.g. "12/26". */
  periodShort: string;
  income: number;
  expense: number;
  transactions: number;
  holder: string;
  isPro: boolean;
}

/** The balance as a bank card, with how spending compares to income beside it. */
export function MonkCard({ periodLabel, periodShort, income, expense, transactions, holder, isPro }: MonkCardProps) {
  const balance = income - expense;
  const spentPct = income > 0 ? Math.round((expense / income) * 100) : null;
  const savedPct = income > 0 ? Math.round((balance / income) * 100) : null;
  const bar = spentPct === null ? 0 : Math.min(100, spentPct);
  const barColor = spentPct === null ? "bg-muted-foreground/30" : spentPct > 100 ? "bg-rose-500" : spentPct > 80 ? "bg-amber-500" : "bg-emerald-500";
  const verdict =
    spentPct === null
      ? expense > 0
        ? "No income logged yet for this period."
        : "Add income and spending to see your balance."
      : spentPct > 100
        ? `You spent ₹${Math.round(expense - income).toLocaleString("en-IN")} more than you earned.`
        : spentPct > 80
          ? `Careful: ${spentPct}% of income is already spent.`
          : `Nice: you kept ${savedPct}% of your income.`;

  return (
    <div className="grid sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-5 items-center">
      {/* The card */}
      <div className="[perspective:1200px]">
        <div
          className={`group relative w-full max-w-[440px] mx-auto aspect-[1.586] rounded-[22px] p-5 sm:p-6 overflow-hidden text-white shadow-[0_20px_50px_-15px_rgba(59,49,214,0.55)] transition-transform duration-500 ease-out hover:[transform:rotateX(6deg)_rotateY(-8deg)] ${
            isPro
              ? "bg-[linear-gradient(135deg,#1a1205_0%,#3b2a07_40%,#0f0b04_100%)]"
              : "bg-[linear-gradient(135deg,#0b1030_0%,#2b1f7a_45%,#07081a_100%)]"
          }`}
        >
          {/* Glow, fine grid and a light sheen that moves on hover */}
          <div className={`absolute -top-16 -right-10 w-56 h-56 rounded-full blur-3xl opacity-60 ${isPro ? "bg-amber-400/40" : "bg-[#5B6CFF]/50"}`} />
          <div className="absolute -bottom-20 -left-10 w-48 h-48 rounded-full blur-3xl opacity-40 bg-fuchsia-500/30" />
          <div className="absolute inset-0 opacity-[0.07] [background-image:linear-gradient(rgba(255,255,255,.8)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,.8)_1px,transparent_1px)] [background-size:22px_22px]" />
          <div className="absolute inset-0 bg-[linear-gradient(115deg,transparent_35%,rgba(255,255,255,0.16)_50%,transparent_65%)] translate-x-[-60%] group-hover:translate-x-[60%] transition-transform duration-1000 ease-out" />
          <div className="absolute inset-0 rounded-[22px] ring-1 ring-inset ring-white/15" />

          <div className="relative h-full flex flex-col justify-between">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[10px] font-semibold tracking-[0.25em] text-white/60">{isPro ? "MONK PRO" : "MONK CARD"}</p>
                <p className="text-[11px] text-white/70 mt-0.5">{periodLabel}</p>
              </div>
              <Nfc className="w-5 h-5 text-white/70" aria-hidden />
            </div>

            <div className="flex items-center gap-3">
              {/* Chip */}
              <div
                aria-hidden
                className={`w-10 h-7 rounded-md relative overflow-hidden ${isPro ? "bg-gradient-to-br from-amber-200 to-amber-500" : "bg-gradient-to-br from-amber-100 to-amber-400"}`}
              >
                <div className="absolute inset-y-0 left-1/3 w-px bg-black/25" />
                <div className="absolute inset-y-0 right-1/3 w-px bg-black/25" />
                <div className="absolute inset-x-0 top-1/2 h-px bg-black/25" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wider text-white/55">Balance</p>
                <p className={`text-2xl sm:text-3xl font-bold font-mono tracking-tight truncate ${balance < 0 ? "text-rose-300" : ""}`}>{formatCurrency(balance)}</p>
              </div>
            </div>

            <div className="flex items-end justify-between gap-3 text-[11px]">
              <div className="min-w-0">
                <p className="text-[9px] uppercase tracking-wider text-white/45">Card holder</p>
                <p className="font-semibold uppercase tracking-wider truncate">{holder || "Monk"}</p>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[9px] uppercase tracking-wider text-white/45">Period</p>
                <p className="font-mono font-semibold">{periodShort}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Income vs spending */}
      <div className="space-y-4 min-w-0">
        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl cat-done">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase opacity-80">
              <ArrowDownLeft className="w-3.5 h-3.5" /> Income
            </span>
            <p className="text-base font-bold font-mono mt-0.5 truncate">{formatCurrency(income)}</p>
          </div>
          <div className="p-3.5 rounded-2xl cat-inbox">
            <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase opacity-80">
              <ArrowUpRight className="w-3.5 h-3.5" /> Spending
            </span>
            <p className="text-base font-bold font-mono mt-0.5 truncate">{formatCurrency(expense)}</p>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-semibold text-card-foreground">Spent of income</span>
            <span className="font-mono font-bold text-card-foreground">{spentPct === null ? "—" : `${spentPct}%`}</span>
          </div>
          <div className="h-2.5 rounded-full bg-muted overflow-hidden" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={bar} aria-label="Spent of income">
            <div className={`h-full rounded-full transition-[width] duration-700 ${barColor}`} style={{ width: `${bar}%` }} />
          </div>
          <p className="text-[11px] text-muted-foreground">{verdict}</p>
        </div>

        <p className="text-[11px] text-muted-foreground">
          {transactions} {transactions === 1 ? "transaction" : "transactions"}
          {savedPct !== null && savedPct > 0 && ` · saved ${formatCurrency(balance)}`}
        </p>
      </div>
    </div>
  );
}
