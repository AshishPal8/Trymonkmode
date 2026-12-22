"use client";

import React, { useState } from "react";
import { Crown, Settings2 } from "lucide-react";
import { usersApi, apiErrorMessage } from "@/lib/api";
import { useFocusStore } from "@/stores/focusStore";
import { useUserStore } from "@/stores/userStore";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

const SHORT = [3, 5, 8, 10, 15];
const LONG = [10, 15, 20, 25, 30];
const EVERY = [2, 3, 4, 5, 6];

function Row({
  label,
  values,
  current,
  unit,
  onPick,
}: {
  label: string;
  values: number[];
  current: number;
  unit: string;
  onPick: (v: number) => void;
}) {
  return (
    <div className="space-y-1">
      <p className="text-[11px] font-semibold text-muted-foreground">{label}</p>
      <div className="flex gap-1">
        {values.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => onPick(v)}
            aria-pressed={current === v}
            className={`px-2 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer ${current === v ? "bg-primary text-primary-foreground border-transparent" : "border-border text-foreground hover:border-primary/50"}`}
          >
            {v}
            {unit}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Focus Timer → break lengths and how often the long break comes (Pro; Free keeps 5 / 15 / every 4). */
export function TimerSettings() {
  const { durationMins, longBreakEvery, setBreakSettings } = useFocusStore();
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const isPro = user.planTier !== "free";
  const [open, setOpen] = useState(false);

  const save = async (patch: {
    shortBreak?: number;
    longBreak?: number;
    longBreakEvery?: number;
  }) => {
    if (!isPro)
      return openUpgrade("Custom break lengths are part of Monk Pro.");
    setBreakSettings(patch);
    const next = {
      focus: durationMins.pomodoro,
      shortBreak: durationMins.shortBreak,
      longBreak: durationMins.longBreak,
      longBreakEvery,
      ...patch,
    };
    setUser({ ...useUserStore.getState().user, pomodoro: next });
    try {
      await usersApi.updateProfile({
        shortBreakDuration: next.shortBreak,
        longBreakDuration: next.longBreak,
        longBreakEvery: next.longBreakEvery,
      });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save your timer settings."));
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
        >
          <Settings2 className="w-3 h-3" />
          Long break after every {longBreakEvery} sessions
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-xs font-bold text-foreground">Timer settings</p>
          {!isPro && (
            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary inline-flex items-center gap-1">
              <Crown className="w-3 h-3" /> Pro
            </span>
          )}
        </div>
        <Row
          label="Short break"
          values={SHORT}
          current={durationMins.shortBreak}
          unit="m"
          onPick={(v) => save({ shortBreak: v })}
        />
        <Row
          label="Long break"
          values={LONG}
          current={durationMins.longBreak}
          unit="m"
          onPick={(v) => save({ longBreak: v })}
        />
        <Row
          label="Long break after how many sessions"
          values={EVERY}
          current={longBreakEvery}
          unit=""
          onPick={(v) => save({ longBreakEvery: v })}
        />
        <p className="text-[10px] text-muted-foreground">
          Focus length: use the minute buttons above the timer. Saved to your
          account.
        </p>
        <div className="flex justify-end">
          <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
            Done
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
