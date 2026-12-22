"use client";

import React, { useEffect, useState } from "react";
import { Check, Crown, Palette } from "lucide-react";
import { ACCENT_THEMES, DEFAULT_ACCENT, applyAccent, type AccentId } from "@/lib/themes";
import { useUserStore } from "@/stores/userStore";
import { useBillingStore } from "@/stores/billingStore";
import { Button } from "@/components/ui/button";

/**
 * Profile → Preferences: app colour theme. Pro users switch instantly.
 * Free users can try any theme live; it goes back when they leave, unless they upgrade.
 */
export function AccentPicker() {
  const user = useUserStore((s) => s.user);
  const theme = useUserStore((s) => s.theme);
  const setAccent = useUserStore((s) => s.setAccent);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const isPro = user.planTier !== "free";
  const saved = user.accent ?? DEFAULT_ACCENT;
  const [preview, setPreview] = useState<AccentId | null>(null);

  // A preview never outlives the picker.
  useEffect(() => () => applyAccent(useUserStore.getState().user.accent ?? DEFAULT_ACCENT), []);

  const pick = (id: AccentId) => {
    const t = ACCENT_THEMES.find((x) => x.id === id)!;
    if (isPro || !t.pro) {
      setPreview(null);
      if (id !== saved) setAccent(id);
      return;
    }
    setPreview(id);
    applyAccent(id);
  };

  const shown = preview ?? saved;
  const previewTheme = preview ? ACCENT_THEMES.find((t) => t.id === preview) : null;
  const dark = theme === "dark";

  return (
    <div className="p-4 rounded-2xl bg-muted/60 border border-border space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <Palette className="w-3.5 h-3.5 text-primary" /> Colour theme
          </h4>
          <p className="text-[11px] text-muted-foreground">Make the app yours. Each one is tuned for light and dark mode.</p>
        </div>
        {!isPro && (
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary inline-flex items-center gap-1 shrink-0">
            <Crown className="w-3 h-3" /> Pro
          </span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Colour theme">
        {ACCENT_THEMES.map((t) => {
          const selected = shown === t.id;
          const locked = t.pro && !isPro;
          const color = t.swatch[dark ? 1 : 0];
          return (
            <button
              key={t.id}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => pick(t.id)}
              className={`relative p-2.5 rounded-xl border text-left transition cursor-pointer ${
                selected ? "border-primary ring-2 ring-primary/30 bg-card" : "border-border bg-card/60 hover:border-foreground/20"
              }`}
            >
              <span className="flex items-center gap-2">
                {/* Swatch: the accent with a soft glow, like a lit gem */}
                <span
                  className="relative w-7 h-7 rounded-full shrink-0 flex items-center justify-center"
                  style={{ background: `radial-gradient(circle at 30% 30%, color-mix(in srgb, ${color} 55%, white), ${color} 70%)`, boxShadow: `0 2px 10px color-mix(in srgb, ${color} 45%, transparent)` }}
                  aria-hidden
                >
                  {selected && <Check className="w-3.5 h-3.5 text-white" />}
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-bold text-foreground truncate">{t.name}</span>
                  <span className="block text-[10px] leading-tight text-muted-foreground line-clamp-2">{t.vibe}</span>
                </span>
              </span>
              {locked && <Crown className="absolute top-1.5 right-1.5 w-3 h-3 text-muted-foreground" aria-label="Pro" />}
            </button>
          );
        })}
      </div>

      {previewTheme && (
        <div className="flex items-center justify-between gap-3 p-2.5 rounded-xl border border-primary/30 bg-primary/5">
          <p className="text-[11px] text-foreground">
            Previewing <span className="font-semibold">{previewTheme.name}</span>. It goes back when you close this.
          </p>
          <Button size="sm" onClick={() => openUpgrade(`Keep ${previewTheme.name} and every colour theme with Monk Pro.`)} className="shrink-0">
            <Crown /> Keep it
          </Button>
        </div>
      )}
    </div>
  );
}
