"use client";

import React, { useEffect, useState } from "react";
import { Heart, ListPlus, Loader2, Lock, RefreshCw, ShieldCheck, Sparkles } from "lucide-react";
import type { JournalCompanionData } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { useTaskStore } from "@/stores/taskStore";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";

const tomorrow = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/** Journal → "Reflect with AI". Only reads entries after the user allows it; locked entries never. */
export function JournalCompanionModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [range, setRange] = useState<"7" | "30">("7");
  const [data, setData] = useState<JournalCompanionData | null>(null);
  const [busy, setBusy] = useState(false);
  const [savingConsent, setSavingConsent] = useState(false);
  const [taskAdded, setTaskAdded] = useState(false);
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const addTask = useTaskStore((s) => s.addTask);

  useEffect(() => {
    if (!isOpen) return;
    loadMe(true);
    aiApi
      .journalCompanion(Number(range) as 7 | 30)
      .then((res) => setData(res.data.data))
      .catch((err) => toast.error(apiErrorMessage(err, "Couldn't load your journal.")));
  }, [isOpen, range, loadMe]);

  if (!isOpen) return null;

  const cost = featureCost(me, "journal_companion");
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;
  const insight = data?.insight ?? null;

  const setConsent = async (value: boolean) => {
    setSavingConsent(true);
    try {
      await aiApi.setConsent({ journal: value });
      setData(data ? { ...data, consent: value, insight: value ? data.insight : null } : data);
      loadMe(true);
      toast.success(value ? "AI can now read your journal (not locked entries)." : "Turned off. AI notes from your journal were deleted.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save that."));
    } finally {
      setSavingConsent(false);
    }
  };

  const reflect = async () => {
    setBusy(true);
    try {
      const res = await aiApi.generateJournalCompanion(Number(range) as 7 | 30);
      setData(res.data.data);
      setTaskAdded(false);
      if (res.data.data.credits) setCredits(res.data.data.credits);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't reflect right now. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const addAsTask = () => {
    if (!insight) return;
    addTask({
      title: insight.nextAction.title,
      description: insight.nextAction.why,
      priority: "P2",
      dueDate: tomorrow(),
      category: "Personal",
      tags: ["#Reflection"],
      subtasks: [],
      completed: false,
      quadrant: "notUrgent-important",
    });
    setTaskAdded(true);
  };

  const s = data?.stats;
  const trend =
    s && s.firstHalfAvg !== null && s.secondHalfAvg !== null && s.firstHalfAvg !== s.secondHalfAvg
      ? `, ${s.secondHalfAvg > s.firstHalfAvg ? "rising" : "falling"} from ${s.firstHalfAvg} to ${s.secondHalfAvg}`
      : "";

  return (
    <Modal isOpen onClose={() => !busy && onClose()} title="Reflect with AI" description="A gentle look back at what you've written." icon={<Sparkles className="w-4 h-4" />} maxWidth="lg">
      {!data ? (
        <p className="text-xs text-muted-foreground py-6 text-center">Loading…</p>
      ) : !data.consent ? (
        <div className="space-y-3 pt-1">
          <div className="flex items-start gap-3 p-3 rounded-xl border border-border bg-muted/30">
            <ShieldCheck className="w-5 h-5 text-primary shrink-0 mt-0.5" />
            <div className="text-xs text-muted-foreground space-y-1.5">
              <p className="text-sm font-semibold text-foreground">Your journal stays private unless you allow this.</p>
              <p>If you switch it on, your recent entries are sent to our AI provider (Google Gemini) only when you press Reflect, to write a summary for you.</p>
              <p>🔒 Locked entries are never sent. You can switch this off any time here or in Profile → Plan, and the AI notes are deleted.</p>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Not now
            </Button>
            <Button onClick={() => setConsent(true)} disabled={savingConsent}>
              {savingConsent && <Loader2 className="animate-spin" />} Allow AI to read my journal
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          <SegmentedTabs
            value={range}
            onChange={setRange}
            size="sm"
            options={[
              { value: "7", label: "Last 7 days" },
              { value: "30", label: "Last 30 days" },
            ]}
          />
          {s && (
            <p className="text-[11px] text-muted-foreground">
              {s.entries} {s.entries === 1 ? "entry" : "entries"}
              {s.avgRating !== null && ` · average day ${s.avgRating}/10${trend}`}
              {s.moods.length > 0 && s.moods[0].count > 1 && s.moods[0].count > (s.moods[1]?.count ?? 0) && ` · mostly ${s.moods[0].mood}`}
            </p>
          )}

          {insight ? (
            <div className="space-y-3 max-h-[52vh] overflow-y-auto pr-1">
              {insight.supportNote && (
                <div className="flex items-start gap-2 p-3 rounded-xl border border-rose-500/30 bg-rose-500/5">
                  <Heart className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-foreground leading-relaxed">{insight.supportNote}</p>
                </div>
              )}
              <p className="text-sm text-foreground leading-relaxed">{insight.summary}</p>
              {insight.themes.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">What keeps coming up</p>
                  <ul className="space-y-1.5">
                    {insight.themes.map((t, i) => (
                      <li key={i} className="text-xs">
                        <span className="font-semibold text-foreground">{t.name}</span>
                        <span className="text-muted-foreground"> · {t.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {insight.moodNote && (
                <p className="text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Your mood: </span>
                  {insight.moodNote}
                </p>
              )}
              {insight.questions.length > 0 && (
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">To think about</p>
                  <ul className="space-y-1 text-xs text-foreground italic">
                    {insight.questions.map((q, i) => (
                      <li key={i}>“{q}”</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-primary/25 bg-primary/5">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">Next small step: {insight.nextAction.title}</p>
                  <p className="text-[11px] text-muted-foreground">{insight.nextAction.why}</p>
                </div>
                <Button size="sm" variant={taskAdded ? "outline" : "default"} disabled={taskAdded} onClick={addAsTask} className="shrink-0">
                  <ListPlus /> {taskAdded ? "Added" : "Add as task"}
                </Button>
              </div>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              {s && s.entries < 2
                ? "Write at least 2 entries in this period, then come back to reflect."
                : "Get a short reflection: what keeps coming up, how your mood moves, 3 questions, and one small next step."}
            </p>
          )}

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
            <button
              type="button"
              onClick={() => setConsent(false)}
              disabled={savingConsent}
              className="text-[11px] text-muted-foreground hover:text-rose-500 underline-offset-2 hover:underline cursor-pointer"
            >
              Stop AI access & delete notes
            </button>
            {notEnough ? (
              <Button onClick={() => credits?.isTrial && openUpgrade("You've used your free AI credits. Upgrade for 300 every month.")} disabled={!credits?.isTrial}>
                <Lock /> {credits?.isTrial ? "Upgrade to reflect" : "Out of credits"}
              </Button>
            ) : (
              <Button onClick={reflect} disabled={busy || !s || s.entries < 2 || cost?.enabled === false} variant={insight ? "outline" : "default"}>
                {busy ? <Loader2 className="animate-spin" /> : insight ? <RefreshCw /> : <Sparkles />}
                {busy ? "Reading your entries…" : insight ? "Reflect again" : "Reflect"}
                {cost && !busy && <span className="font-normal opacity-70">· {cost.credits} cr</span>}
              </Button>
            )}
          </div>
        </div>
      )}
    </Modal>
  );
}
