"use client";

import React, { useState } from "react";
import { Check, Crown, Loader2, ShieldCheck } from "lucide-react";
import type { PaidPlanId } from "@/lib/types";
import { formatRupees, PLANS, PRO_MONTHLY_PRICE, PRO_YEARLY_PRICE, YEARLY_SAVING_PCT } from "@/lib/plans";
import { useBillingStore } from "@/stores/billingStore";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";

const PRO_FEATURES = PLANS.find((p) => p.id === "pro_monthly")!.features.slice(1);

const BILLING_OPTIONS = [
  { value: "pro_yearly" as const, label: `Yearly · save ${YEARLY_SAVING_PCT}%` },
  { value: "pro_monthly" as const, label: "Monthly" },
];

/** Our own upgrade screen. Only the payment step itself is Razorpay's window. */
export function UpgradeModal() {
  const { isUpgradeOpen, upgradeReason, step, config, closeUpgrade, upgrade } = useBillingStore();
  const [planId, setPlanId] = useState<PaidPlanId>("pro_yearly");
  if (!isUpgradeOpen) return null;

  const isYearly = planId === "pro_yearly";
  const price = isYearly ? PRO_YEARLY_PRICE : PRO_MONTHLY_PRICE;
  const isBusy = step === "paying" || step === "verifying";

  return (
    <Modal isOpen onClose={closeUpgrade} title="Upgrade to Monk Pro" icon={<Crown className="w-4 h-4" />} maxWidth="md">
      {step === "done" ? (
        <div className="text-center space-y-3 py-4">
          <div className="text-5xl">🎉</div>
          <h3 className="text-lg font-bold text-foreground">You&apos;re on Pro</h3>
          <p className="text-sm text-muted-foreground">
            Thanks for supporting TryMonkMode. A receipt is on its way to your email.
          </p>
          <Button size="lg" onClick={closeUpgrade} className="w-full">
            Back to work
          </Button>
        </div>
      ) : (
        <div className="space-y-5 pt-1">
          {upgradeReason && (
            <p className="text-sm text-foreground rounded-xl border border-primary/30 bg-primary/5 px-3 py-2">{upgradeReason}</p>
          )}
          <SegmentedTabs value={planId} onChange={setPlanId} options={BILLING_OPTIONS} className="w-full" />

          <div>
            <p className="text-3xl font-extrabold text-foreground">
              {formatRupees(price)}
              <span className="text-sm font-semibold text-muted-foreground"> / {isYearly ? "year" : "month"}</span>
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {isYearly
                ? `That's ${formatRupees(Math.round(PRO_YEARLY_PRICE / 12))} a month. Renews yearly, cancel anytime.`
                : "Renews monthly, cancel anytime."}
            </p>
          </div>

          <ul className="space-y-2">
            {PRO_FEATURES.map((f) => (
              <li key={f.text} className="flex items-start gap-2 text-sm text-foreground">
                <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                <span>
                  {f.text}
                  {f.soon && <span className="ml-1.5 text-[10px] font-bold text-muted-foreground">SOON</span>}
                </span>
              </li>
            ))}
          </ul>

          {config && !config.enabled ? (
            <p className="text-sm text-muted-foreground text-center py-2">Payments open soon. Thanks for your patience!</p>
          ) : (
            <Button size="lg" onClick={() => upgrade(planId)} disabled={isBusy || !config} className="w-full">
              {isBusy && <Loader2 className="animate-spin" />}
              {step === "paying" ? "Opening payment…" : step === "verifying" ? "Confirming your payment…" : `Pay ${formatRupees(price)}`}
            </Button>
          )}

          <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
            <ShieldCheck className="w-3.5 h-3.5" />
            Secure payment by Razorpay · UPI, cards, netbanking · 7-day refund on your first payment
          </p>
        </div>
      )}
    </Modal>
  );
}
