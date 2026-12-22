"use client";

import React, { useEffect } from "react";
import { Crown } from "lucide-react";
import { useBillingStore } from "@/stores/billingStore";
import { formatRupees } from "@/lib/plans";
import { formatDatePretty } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm-dialog";
import { AiCreditsCard } from "./AiCreditsCard";
import { DataExportCard } from "./DataExportCard";

const day = (iso: string) => formatDatePretty(iso.slice(0, 10));

/** Profile → Plan: current plan, renewal date, cancel, payment history. */
export function BillingTab() {
  const { billing, loadBilling, openUpgrade, cancel } = useBillingStore();
  const { confirm, confirmDialog } = useConfirm();

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  if (!billing) return <p className="text-xs text-muted-foreground py-6 text-center">Loading your plan…</p>;

  const isPro = billing.tier !== "free";

  const handleCancel = async () => {
    const ok = await confirm({
      title: "Cancel Monk Pro?",
      description: billing.periodEnd
        ? `You won't be charged again. Pro stays on until ${day(billing.periodEnd)}, then your account moves to Free. Nothing is deleted.`
        : "You won't be charged again.",
      confirmLabel: "Cancel renewal",
      destructive: true,
    });
    if (ok) cancel();
  };

  return (
    <div className="space-y-5">
      <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-2">
        <div className="flex items-center gap-2">
          <Crown className={`w-4 h-4 ${isPro ? "text-primary" : "text-muted-foreground"}`} />
          <p className="text-sm font-bold text-foreground">
            {!isPro ? "Free plan" : billing.planId === "pro_monthly" ? "Monk Pro · monthly" : billing.planId === "pro_yearly" ? "Monk Pro · yearly" : "Monk Pro"}
          </p>
        </div>
        {isPro && billing.periodEnd && (
          <p className="text-xs text-muted-foreground">
            {billing.cancelAtPeriodEnd
              ? `Cancelled. Pro stays on until ${day(billing.periodEnd)}.`
              : billing.status === "past_due"
                ? `Your last renewal didn't go through. Razorpay will retry; Pro stays on for now.`
                : `Renews on ${day(billing.periodEnd)}.`}
          </p>
        )}
        {isPro && !billing.planId && <p className="text-xs text-muted-foreground">Given to you by the TryMonkMode team.</p>}

        <div className="pt-1">
          {!isPro || billing.cancelAtPeriodEnd ? (
            <Button type="button" onClick={() => openUpgrade()}>
              {isPro ? "Renew Pro" : "Upgrade to Pro"}
            </Button>
          ) : (
            billing.planId && (
              <Button type="button" variant="outline" onClick={handleCancel}>
                Cancel renewal
              </Button>
            )
          )}
        </div>
      </div>

      <AiCreditsCard />

      <DataExportCard />

      <div>
        <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground mb-2">Payments</p>
        {billing.payments.length === 0 ? (
          <p className="text-xs text-muted-foreground">No payments yet.</p>
        ) : (
          <ul className="divide-y divide-border">
            {billing.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between py-2 text-xs">
                <span className="text-foreground">{day(p.createdAt)}</span>
                <span className="text-muted-foreground capitalize">{p.method ?? ""}</span>
                <span className={p.status === "captured" ? "font-semibold text-foreground" : "text-muted-foreground"}>
                  {formatRupees(p.amount)} {p.status !== "captured" && `· ${p.status}`}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="text-[11px] text-muted-foreground mt-3">
          Need a refund or invoice? Email support@trymonkmode.in with the payment date.
        </p>
      </div>
      {confirmDialog}
    </div>
  );
}
