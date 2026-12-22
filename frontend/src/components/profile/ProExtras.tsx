"use client";

import React, { useState } from "react";
import { CalendarSync, Check, Copy, Crown, Loader2, Sparkles } from "lucide-react";
import { apiErrorMessage, calendarSyncApi, usersApi } from "@/lib/api";
import { useUserStore } from "@/stores/userStore";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { AVATAR_FRAMES, UserAvatar } from "@/components/ui/UserAvatar";

/** Profile → Preferences: a ring around your avatar, seen by friends and on leaderboards (Pro). */
export function AvatarFramePicker() {
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const isPro = user.planTier !== "free";
  const current = user.avatarFrame ?? "none";

  const pick = async (frame: string) => {
    if (!isPro && frame !== "none") return openUpgrade("Avatar frames are part of Monk Pro.");
    const before = current;
    setUser({ ...user, avatarFrame: frame });
    try {
      await usersApi.updateProfile({ avatarFrame: frame });
    } catch (err) {
      setUser({ ...useUserStore.getState().user, avatarFrame: before });
      toast.error(apiErrorMessage(err, "Couldn't save the frame."));
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-muted/60 border border-border space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-primary" /> Avatar frame
          </h4>
          <p className="text-[11px] text-muted-foreground">Friends see it on leaderboards, groups and challenges.</p>
        </div>
        {!isPro && (
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary inline-flex items-center gap-1 shrink-0">
            <Crown className="w-3 h-3" /> Pro
          </span>
        )}
      </div>
      <div className="grid grid-cols-6 gap-2" role="radiogroup" aria-label="Avatar frame">
        {Object.entries(AVATAR_FRAMES).map(([id, f]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={current === id}
            onClick={() => pick(id)}
            className={`flex flex-col items-center gap-1 p-1.5 rounded-xl border transition cursor-pointer ${current === id ? "border-primary bg-card" : "border-transparent hover:bg-card/60"}`}
          >
            <UserAvatar name={user.name || "Me"} avatarUrl={user.avatar} size="sm" frame={id} />
            <span className="text-[10px] font-semibold text-muted-foreground flex items-center gap-0.5">
              {current === id && <Check className="w-2.5 h-2.5 text-primary" />}
              {f.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/** Profile → Preferences: private calendar link for Google / Apple / Outlook (Pro). */
export function CalendarSyncCard() {
  const user = useUserStore((s) => s.user);
  const setUser = useUserStore((s) => s.setUser);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const isPro = user.planTier !== "free";
  const token = user.calendarFeedToken;
  const url = token && typeof window !== "undefined" ? `${window.location.origin}/api/v1/calendar-feed/${token}.ics` : "";

  const turnOn = async () => {
    if (!isPro) return openUpgrade("Syncing your tasks to Google Calendar is part of Monk Pro.");
    setBusy(true);
    try {
      const res = await calendarSyncApi.enable();
      setUser({ ...useUserStore.getState().user, calendarFeedToken: res.data.data.token });
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't create the link."));
    } finally {
      setBusy(false);
    }
  };

  const turnOff = async () => {
    setBusy(true);
    try {
      await calendarSyncApi.disable();
      setUser({ ...useUserStore.getState().user, calendarFeedToken: null });
      toast.success("Calendar link turned off.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't turn it off."));
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Couldn't copy. Select the link and copy it.");
    }
  };

  return (
    <div className="p-4 rounded-2xl bg-muted/60 border border-border space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h4 className="text-xs font-bold text-foreground flex items-center gap-1.5">
            <CalendarSync className="w-3.5 h-3.5 text-primary" /> Sync to Google Calendar
          </h4>
          <p className="text-[11px] text-muted-foreground">Your tasks and events show up in Google, Apple or Outlook Calendar.</p>
        </div>
        {!isPro && (
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-primary/10 text-primary inline-flex items-center gap-1 shrink-0">
            <Crown className="w-3 h-3" /> Pro
          </span>
        )}
      </div>

      {token && isPro ? (
        <div className="space-y-2">
          <div className="flex gap-2">
            <input readOnly value={url} onFocus={(e) => e.target.select()} className="flex-1 min-w-0 bg-background border border-border rounded-xl px-3 py-2 text-[11px] font-mono text-foreground" aria-label="Your private calendar link" />
            <Button size="sm" variant="outline" onClick={copy} className="shrink-0 h-auto">
              {copied ? <Check /> : <Copy />} {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <ol className="text-[11px] text-muted-foreground list-decimal pl-4 space-y-0.5">
            <li>
              Open Google Calendar on a computer → <span className="font-semibold text-foreground">Other calendars</span> → <span className="font-semibold text-foreground">+</span> →{" "}
              <span className="font-semibold text-foreground">From URL</span>.
            </li>
            <li>Paste the link and click Add calendar. Google refreshes it every few hours.</li>
          </ol>
          <p className="text-[10px] text-muted-foreground">Keep this link private: anyone with it can see your schedule.</p>
          <div className="flex gap-2">
            <Button size="sm" variant="ghost" onClick={turnOn} disabled={busy}>
              New link
            </Button>
            <Button size="sm" variant="ghost" onClick={turnOff} disabled={busy} className="text-rose-600 dark:text-rose-400">
              Turn off
            </Button>
          </div>
        </div>
      ) : (
        <Button size="sm" onClick={turnOn} disabled={busy}>
          {busy ? <Loader2 className="animate-spin" /> : isPro ? <CalendarSync /> : <Crown />} Get my calendar link
        </Button>
      )}
    </div>
  );
}
