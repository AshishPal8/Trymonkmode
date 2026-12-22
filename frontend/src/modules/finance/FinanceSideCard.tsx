"use client";

import React from "react";
import { Check, Crown, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useBillingStore } from "@/stores/billingStore";

const PRO_POINTS = ["Monthly budgets and savings goals", "Rent and bills logged for you", "6-month spending report"];

/**
 * The small card beside the balance. Free: what Pro adds for money, in three
 * lines, with one button. Pro: a shortcut to the AI money summary.
 */
export function FinanceSideCard({ isPro, onSummary }: { isPro: boolean; onSummary: () => void }) {
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  if (isPro) {
    return (
      <section className="ios-card rounded-3xl p-5 flex flex-col gap-3 h-full">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-primary" /> AI money summary
        </h3>
        <p className="text-xs text-muted-foreground leading-relaxed">Where your money went this month and one thing to change.</p>
        <Button size="sm" onClick={onSummary} className="mt-auto rounded-xl">
          Get summary
        </Button>
      </section>
    );
  }

  return (
    <section className="ios-card rounded-3xl p-5 flex flex-col gap-3 h-full">
      <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
        <Crown className="w-4 h-4 text-primary" /> More with Pro
      </h3>
      <ul className="space-y-2">
        {PRO_POINTS.map((p) => (
          <li key={p} className="flex items-start gap-2 text-xs text-muted-foreground leading-snug">
            <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" strokeWidth={3} />
            {p}
          </li>
        ))}
      </ul>
      <Button size="sm" onClick={() => openUpgrade("Budgets, repeating bills and spending reports are part of Monk Pro.")} className="mt-auto rounded-xl">
        Unlock
      </Button>
    </section>
  );
}
