"use client";

import React from "react";
import { ChevronRight, Crown } from "lucide-react";
import { useBillingStore } from "@/stores/billingStore";

/** Phones and tablets only: on desktop the sidebar has the upgrade button. */
export function UpgradeCard() {
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  return (
    <button
      type="button"
      onClick={() => openUpgrade()}
      className="lg:hidden w-full flex items-center gap-3 p-3.5 rounded-3xl border border-primary/30 bg-gradient-to-r from-primary/20 to-primary/5 text-left active:scale-[0.99] transition cursor-pointer"
    >
      <span className="w-10 h-10 rounded-2xl bg-primary text-primary-foreground flex items-center justify-center shrink-0">
        <Crown className="w-5 h-5" />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block text-sm font-bold text-foreground">Upgrade to Pro</span>
        <span className="block text-[11px] text-muted-foreground">AI tips, more AI credits and deeper insights.</span>
      </span>
      <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
    </button>
  );
}
