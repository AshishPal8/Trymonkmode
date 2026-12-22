"use client";

import React, { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import type { MyAchievement, MyAchievements } from "@/lib/types";
import { achievementsApi } from "@/lib/api";
import { formatDatePretty } from "@/lib/utils";

// Rarer badges get a coloured frame, a glow once unlocked, and a label.
const RARITY = {
  common: { label: "", frame: "border-border", glow: "", tag: "" },
  rare: { label: "Rare", frame: "border-sky-400/50", glow: "shadow-[0_0_18px_-4px_rgba(56,189,248,0.55)]", tag: "bg-sky-500/10 text-sky-600 dark:text-sky-400" },
  epic: { label: "Epic", frame: "border-violet-400/60", glow: "shadow-[0_0_22px_-4px_rgba(167,139,250,0.65)]", tag: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
  legendary: {
    label: "Legendary",
    frame: "border-amber-400/70",
    glow: "shadow-[0_0_26px_-4px_rgba(251,191,36,0.7)] bg-gradient-to-b from-amber-400/10 to-transparent",
    tag: "bg-gradient-to-r from-amber-400 to-orange-500 text-white",
  },
} as const;

function Badge({ badge }: { badge: MyAchievement }) {
  const isUnlocked = !!badge.unlockedAt;
  const r = RARITY[badge.rarity ?? "common"];
  return (
    <div
      className={`relative ios-card rounded-2xl border p-3 ${r.label ? "pt-6" : ""} text-center space-y-1.5 ${r.frame} ${isUnlocked ? r.glow : "opacity-60"}`}
      title={badge.description}
    >
      {r.label && <span className={`absolute top-1.5 right-1.5 text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md ${r.tag}`}>{r.label}</span>}
      <div className={`text-3xl ${isUnlocked ? "" : "grayscale"}`}>{badge.emoji}</div>
      <p className="text-xs font-bold text-foreground leading-tight">{badge.title}</p>
      <p className="text-[10px] text-muted-foreground leading-snug">{badge.description}</p>
      {isUnlocked ? (
        <p className="text-[10px] font-semibold text-primary">{formatDatePretty(badge.unlockedAt!.slice(0, 10))}</p>
      ) : (
        <div className="space-y-1 pt-0.5">
          <div className="w-full h-1 rounded-full bg-muted overflow-hidden">
            <div className="h-full rounded-full bg-primary" style={{ width: `${badge.progress}%` }} />
          </div>
          <p className="text-[10px] text-muted-foreground flex items-center justify-center gap-1">
            <Lock className="w-2.5 h-2.5" />
            {badge.current} / {badge.threshold} {badge.unit}
          </p>
        </div>
      )}
    </div>
  );
}

/** Every badge: unlocked ones in colour with the date, locked ones with progress. */
export function BadgeCollection() {
  const [data, setData] = useState<MyAchievements | null>(null);

  useEffect(() => {
    achievementsApi
      .mine()
      .then((res) => setData(res.data.data))
      .catch(() => setData({ items: [], unlockedCount: 0, total: 0 }));
  }, []);

  if (!data) return <p className="text-xs text-muted-foreground py-6 text-center">Loading badges…</p>;

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        <span className="font-bold text-foreground">{data.unlockedCount}</span> of {data.total} badges unlocked
      </p>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {data.items.map((badge) => (
          <Badge key={badge.id} badge={badge} />
        ))}
      </div>
    </div>
  );
}
