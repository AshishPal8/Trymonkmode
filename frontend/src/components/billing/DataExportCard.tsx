"use client";

import React, { useState } from "react";
import { Download, Loader2, Lock } from "lucide-react";
import { downloadExport, type ExportKind } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";

const FILES: { kind: ExportKind; label: string; hint: string }[] = [
  { kind: "json", label: "Everything", hint: "JSON · all your data" },
  { kind: "tasks.csv", label: "Tasks", hint: "CSV · opens in Excel" },
  { kind: "money.csv", label: "Money", hint: "CSV · opens in Excel" },
  { kind: "focus.csv", label: "Focus sessions", hint: "CSV · opens in Excel" },
];

/** Profile → Plan: download your data (Pro). */
export function DataExportCard() {
  const isPro = useUserStore((s) => s.user.planTier) !== "free";
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const [busy, setBusy] = useState<ExportKind | null>(null);

  const download = async (kind: ExportKind) => {
    if (!isPro) return openUpgrade("Exporting your data is part of Monk Pro.");
    setBusy(kind);
    try {
      await downloadExport(kind);
    } catch {
      toast.error("Couldn't prepare the file. Try again in a minute.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="p-4 rounded-2xl border border-border bg-muted/30 space-y-3">
      <div className="flex items-center gap-2">
        <Download className="w-4 h-4 text-primary" />
        <p className="text-sm font-bold text-foreground">Your data</p>
        {!isPro && <span className="text-[10px] font-bold text-muted-foreground ml-auto inline-flex items-center gap-1"><Lock className="w-3 h-3" /> Pro</span>}
      </div>
      <p className="text-xs text-muted-foreground">Download a copy of everything you&apos;ve added. It&apos;s yours.</p>
      <div className="grid grid-cols-2 gap-2">
        {FILES.map((f) => (
          <Button key={f.kind} variant="outline" onClick={() => download(f.kind)} disabled={busy !== null} className="h-auto py-2 flex-col items-start gap-0">
            <span className="text-xs font-semibold flex items-center gap-1.5">
              {busy === f.kind ? <Loader2 className="w-3 h-3 animate-spin" /> : isPro ? <Download className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
              {f.label}
            </span>
            <span className="text-[10px] font-normal text-muted-foreground">{f.hint}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
