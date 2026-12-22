"use client";

import React, { useState } from "react";
import { Award, Crown, Flame, LogOut, Moon, Settings, Sun } from "lucide-react";
import { useApp } from "@/lib/store";
import { useTheme } from "@/hooks/useTheme";
import { useBillingStore } from "@/stores/billingStore";
import { DropdownMenu, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { Hint } from "@/components/ui/hint";

/**
 * The profile menu: streak, level, settings, theme, upgrade and sign out.
 * `children` is the button that opens it (avatar on phones, profile row in the sidebar).
 */
export function UserMenu({
  children,
  side = "bottom",
  align = "end",
  hint,
}: {
  children: React.ReactNode;
  side?: "bottom" | "right" | "top";
  align?: "start" | "end";
  /** Hover label for the trigger, e.g. when the sidebar is collapsed. */
  hint?: string;
}) {
  const [open, setOpen] = useState(false);
  const { user, logout, openProfileModal } = useApp();
  const { theme, setTheme } = useTheme();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const close = (then: () => void) => () => {
    setOpen(false);
    then();
  };

  const row = "w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-semibold hover:bg-muted/70 cursor-pointer";

  return (
    <DropdownMenu open={open} onOpenChange={setOpen}>
      <Hint label={hint} side="right" disabled={!hint}>
        <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      </Hint>
      <DropdownMenuContent side={side} align={align} className="w-60 p-2.5 space-y-2 text-xs">
        <div className="px-1">
          <p className="font-bold text-foreground text-sm truncate">{user.name || "Member"}</p>
          <p className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5">
            <span className="flex items-center gap-1"><Flame className="w-3 h-3 text-primary" />{user.streak || 0}d streak</span>
            <span className="flex items-center gap-1"><Award className="w-3 h-3 text-primary" />Lvl {user.level || 1}</span>
          </p>
        </div>

        <div className="border-t border-border/50 pt-1.5 space-y-0.5">
          <button type="button" onClick={close(openProfileModal)} className={row}>
            <Settings className="w-3.5 h-3.5 text-primary" /> Profile and settings
          </button>
          {user.planTier === "free" && (
            <button type="button" onClick={close(() => openUpgrade())} className={row}>
              <Crown className="w-3.5 h-3.5 text-primary" /> Upgrade to Pro
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-muted/50">
          {(["light", "dark"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setTheme(mode)}
              className={cn(
                "flex items-center justify-center gap-1.5 py-1.5 rounded-lg font-semibold capitalize cursor-pointer",
                theme === mode ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {mode === "light" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              {mode}
            </button>
          ))}
        </div>

        <button type="button" onClick={logout} className={cn(row, "text-rose-500 hover:bg-rose-500/10")}>
          <LogOut className="w-3.5 h-3.5" /> Sign out
        </button>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
