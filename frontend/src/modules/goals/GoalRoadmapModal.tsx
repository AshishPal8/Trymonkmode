"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowUp, BookOpen, Check, ChevronDown, Loader2, Lock, Sparkles, X } from "lucide-react";
import type { GoalRoadmap, RoadmapTaskKind } from "@/lib/types";
import { apiErrorMessage, goalsApi } from "@/lib/api";
import { postStream } from "@/lib/aiStream";
import { formatDatePretty } from "@/lib/utils";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { useGoalsStore } from "@/stores/goalsStore";
import { useUIStore } from "@/stores/uiStore";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";

type Level = "beginner" | "intermediate" | "advanced";
type RoadmapMilestone = GoalRoadmap["milestones"][number];
type DraftTask = RoadmapMilestone["tasks"][number] & { picked: boolean };
type DraftMilestone = Omit<RoadmapMilestone, "tasks"> & { open: boolean; tasks: DraftTask[] };
type Draft = Omit<GoalRoadmap, "milestones"> & { milestones: DraftMilestone[] };

const KIND_BADGE: Record<RoadmapTaskKind, { label: string; className: string }> = {
  learn: { label: "Learn", className: "bg-primary/10 text-primary" },
  practice: { label: "Practice", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  revision: { label: "Revise", className: "bg-amber-500/10 text-amber-600 dark:text-amber-400" },
  checkpoint: { label: "Check", className: "bg-violet-500/10 text-violet-600 dark:text-violet-400" },
  final: { label: "Final", className: "bg-rose-500/10 text-rose-600 dark:text-rose-400" },
};

type Progress = { title: string; milestones: string[]; tasks: number };

const short = (ymd: string) => formatDatePretty(ymd).replace(/,? \d{4}$/, "");

interface GoalRoadmapModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** Called with the new goal's id after it's saved. */
  onCreated: (goalId: string) => void;
}

/** "AI roadmap": describe a goal → AI drafts milestones + dated tasks → edit → create it all. */
export function GoalRoadmapModal({ isOpen, onClose, onCreated }: GoalRoadmapModalProps) {
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const fetchGoals = useGoalsStore((s) => s.fetchGoals);
  const loadModuleData = useUIStore((s) => s.loadModuleData);

  const [goal, setGoal] = useState("");
  const [days, setDays] = useState<"14" | "30" | "60" | "90">("30");
  const [minutes, setMinutes] = useState<"30" | "60" | "90" | "120">("60");
  const [level, setLevel] = useState<Level>("beginner");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [changes, setChanges] = useState("");

  useEffect(() => {
    if (isOpen) loadMe();
  }, [isOpen, loadMe]);

  if (!isOpen) return null;

  const cost = featureCost(me, "goal_roadmap");
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;

  const close = () => {
    if (busy || saving) return;
    onClose();
  };

  /** Builds the roadmap (or a new version with `change`), showing stages as AI writes them. */
  const generate = async (change?: string) => {
    if (goal.trim().length < 5) return toast.error("Describe your goal in a few words.");
    setBusy(true);
    setProgress({ title: "", milestones: [], tasks: 0 });
    try {
      let result: GoalRoadmap | null = null;
      await postStream(
        "/ai/goals/roadmap/stream",
        {
          goal: goal.trim(),
          days: Number(days),
          minutesPerDay: Number(minutes),
          level,
          ...(change ? { changes: change, outline: draft?.milestones.map((m) => m.title).filter(Boolean) } : {}),
        },
        {
          progress: (p) => setProgress(p as Progress),
          done: (d) => {
            result = d as GoalRoadmap;
          },
        },
      );
      const data = result as GoalRoadmap | null;
      if (!data) throw new Error("AI didn't finish the roadmap. Try again.");
      setCredits(data.credits);
      setDraft({
        ...data,
        milestones: data.milestones.map((m, i) => ({ ...m, open: i === 0, tasks: m.tasks.map((t) => ({ ...t, picked: true })) })),
      });
      setChanges("");
    } catch (err) {
      toast.error(apiErrorMessage(err, (err as Error)?.message || "Couldn't build a roadmap. Try again."));
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const patchMilestone = (i: number, patch: Partial<DraftMilestone>) =>
    draft && setDraft({ ...draft, milestones: draft.milestones.map((m, j) => (j === i ? { ...m, ...patch } : m)) });

  const patchTask = (mi: number, ti: number, patch: Partial<DraftTask>) =>
    draft &&
    patchMilestone(mi, { tasks: draft.milestones[mi].tasks.map((t, j) => (j === ti ? { ...t, ...patch } : t)) });

  const removeTask = (mi: number, ti: number) =>
    draft && patchMilestone(mi, { tasks: draft.milestones[mi].tasks.filter((_, j) => j !== ti) });

  const pickedCount = draft?.milestones.reduce((n, m) => n + m.tasks.filter((t) => t.picked && t.title.trim()).length, 0) ?? 0;

  const save = async () => {
    if (!draft || !draft.title.trim()) return;
    setSaving(true);
    try {
      const milestones = draft.milestones
        .map((m) => ({
          title: m.title.trim(),
          dueDate: m.dueDate,
          tasks: m.tasks
            .filter((t) => t.picked && t.title.trim())
            .map((t) => ({ title: t.title.trim(), dueDate: t.dueDate, priority: t.priority, description: `${t.minutes} min · ${KIND_BADGE[t.kind].label}` })),
        }))
        .filter((m) => m.title);
      const resources = draft.resources.length ? `Resources: ${draft.resources.map((r) => r.name).join(", ")}` : undefined;
      const res = await goalsApi.createWithPlan({
        goal: {
          title: draft.title.trim(),
          why: draft.why.trim() || undefined,
          description: resources,
          category: draft.category,
          kind: "project",
          timeframe: Number(days) <= 31 ? "monthly" : "quarterly",
          startDate: draft.startDate,
          deadline: draft.deadline,
        },
        milestones,
      });
      toast.success(res.data.message);
      await Promise.all([fetchGoals(), loadModuleData("tasks", true)]);
      setDraft(null);
      setGoal("");
      onCreated(String(res.data.data.id));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't create the goal."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={close}
      title="AI goal roadmap"
      description={draft ? "Rename, untick or edit anything, then create the goal." : "Say what you want to achieve. You get weekly milestones and daily tasks."}
      icon={<Sparkles className="w-4 h-4" />}
      maxWidth="xl"
    >
      {busy && progress ? (
        <RoadmapProgress progress={progress} />
      ) : !draft ? (
        <div className="space-y-3.5 pt-1">
          <textarea
            rows={3}
            value={goal}
            maxLength={me?.maxInputChars ?? 4000}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Learn React for a frontend job · Run my first 10K · DSA for placements"
            className="w-full px-3.5 py-2.5 rounded-xl bg-muted/50 border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary text-foreground resize-none"
            autoFocus
          />
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-muted-foreground">How long</p>
            <SegmentedTabs
              value={days}
              onChange={setDays}
              options={[
                { value: "14", label: "2 weeks" },
                { value: "30", label: "30 days" },
                { value: "60", label: "60 days" },
                { value: "90", label: "90 days" },
              ]}
              className="w-full"
            />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground">Time per day</p>
              <SegmentedTabs
                value={minutes}
                onChange={setMinutes}
                size="sm"
                options={[
                  { value: "30", label: "30m" },
                  { value: "60", label: "1h" },
                  { value: "90", label: "1.5h" },
                  { value: "120", label: "2h" },
                ]}
                className="w-full"
              />
            </div>
            <div className="space-y-1.5">
              <p className="text-xs font-semibold text-muted-foreground">Your level</p>
              <SegmentedTabs
                value={level}
                onChange={setLevel}
                size="sm"
                options={[
                  { value: "beginner", label: "New" },
                  { value: "intermediate", label: "Some" },
                  { value: "advanced", label: "Advanced" },
                ]}
                className="w-full"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
            <p className="text-[11px] text-muted-foreground">{cost && credits ? `Uses ${cost.credits} credits · ${credits.remaining} left` : ""}</p>
            {notEnough ? (
              <Button
                onClick={() => credits?.isTrial && openUpgrade("You've used your free AI credits. Upgrade for 300 every month.")}
                disabled={!credits?.isTrial}
              >
                <Lock /> {credits?.isTrial ? "Upgrade for more credits" : "Out of credits this month"}
              </Button>
            ) : (
              <Button onClick={() => generate()} disabled={busy || cost?.enabled === false}>
                {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {busy ? "Building your roadmap…" : cost?.enabled === false ? "Roadmaps are switched off" : "Build my roadmap"}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          <div className="space-y-2">
            <Input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} aria-label="Goal title" className="font-semibold" />
            <Input value={draft.why} onChange={(e) => setDraft({ ...draft, why: e.target.value })} aria-label="Why this goal" placeholder="Why it matters" />
            <p className="text-[11px] text-muted-foreground">
              {draft.category} · {short(draft.startDate)} → {short(draft.deadline)} · {draft.milestones.length} milestones
            </p>
          </div>

          <ul className="space-y-2 max-h-[46vh] overflow-y-auto pr-1">
            {draft.milestones.map((m, mi) => {
              const n = m.tasks.filter((t) => t.picked).length;
              return (
                <li key={mi} className="rounded-xl border border-border bg-card">
                  <div className="flex items-center gap-2 px-3 py-2">
                    <span className="text-[10px] font-bold text-muted-foreground w-5 shrink-0">{mi + 1}</span>
                    <input
                      value={m.title}
                      onChange={(e) => patchMilestone(mi, { title: e.target.value })}
                      className="flex-1 min-w-0 bg-transparent text-sm font-semibold text-foreground focus:outline-none"
                      aria-label="Milestone title"
                    />
                    <span className="text-[11px] text-muted-foreground shrink-0">
                      {n}/{m.tasks.length} · by {short(m.dueDate)}
                    </span>
                    <button
                      type="button"
                      onClick={() => patchMilestone(mi, { open: !m.open })}
                      className="p-1 text-muted-foreground hover:text-foreground cursor-pointer"
                      aria-expanded={m.open}
                      aria-label={m.open ? "Hide tasks" : "Show tasks"}
                    >
                      <ChevronDown className={`w-4 h-4 transition ${m.open ? "rotate-180" : ""}`} />
                    </button>
                  </div>
                  {m.open && (
                    <ul className="border-t border-border/60 px-3 py-1.5 space-y-1">
                      {m.tasks.map((t, ti) => (
                        <li key={ti} className={`flex items-center gap-2 py-0.5 ${t.picked ? "" : "opacity-50"}`}>
                          <input
                            type="checkbox"
                            checked={t.picked}
                            onChange={() => patchTask(mi, ti, { picked: !t.picked })}
                            className="accent-primary shrink-0"
                            aria-label={`Include ${t.title}`}
                          />
                          <span className="text-[11px] text-muted-foreground w-[74px] shrink-0 tabular-nums">{short(t.dueDate)}</span>
                          <input
                            value={t.title}
                            onChange={(e) => patchTask(mi, ti, { title: e.target.value })}
                            className="flex-1 min-w-0 bg-transparent text-xs text-foreground focus:outline-none"
                            aria-label="Task title"
                          />
                          <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">{t.minutes}m</span>
                          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${KIND_BADGE[t.kind].className}`}>
                            {KIND_BADGE[t.kind].label}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeTask(mi, ti)}
                            className="p-0.5 rounded text-muted-foreground/60 hover:text-rose-500 cursor-pointer shrink-0"
                            aria-label={`Remove ${t.title}`}
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </li>
              );
            })}
          </ul>

          {draft.resources.length > 0 && (
            <div className="text-xs">
              <p className="font-semibold text-muted-foreground flex items-center gap-1 mb-1">
                <BookOpen className="w-3.5 h-3.5" /> Suggested resources
              </p>
              <p className="text-foreground">{draft.resources.map((r) => r.name).join(" · ")}</p>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (changes.trim().length >= 3 && !notEnough) generate(changes.trim());
            }}
            className="flex items-center gap-2 rounded-xl border border-border bg-muted/30 px-3 py-1.5 focus-within:ring-2 focus-within:ring-primary/40"
          >
            <Sparkles className="w-3.5 h-3.5 text-primary shrink-0" />
            <input
              value={changes}
              maxLength={1000}
              onChange={(e) => setChanges(e.target.value)}
              placeholder={notEnough ? "Out of credits for changes" : "Ask AI to change it… e.g. lighter on weekends, more practice"}
              disabled={notEnough || saving}
              aria-label="Ask AI to change the roadmap"
              className="flex-1 min-w-0 bg-transparent py-1 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none"
            />
            <button
              type="submit"
              disabled={changes.trim().length < 3 || notEnough || saving}
              aria-label="Rebuild with this change"
              className="p-1.5 rounded-lg bg-primary text-primary-foreground cursor-pointer disabled:opacity-40 disabled:cursor-default"
            >
              <ArrowUp className="w-3.5 h-3.5" />
            </button>
          </form>
          {cost && <p className="text-[10px] text-muted-foreground -mt-1.5">A new version uses {cost.credits} credits.</p>}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
            <Button variant="outline" onClick={() => setDraft(null)} disabled={saving}>
              <ArrowLeft /> Change
            </Button>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-muted-foreground hidden sm:inline">{draft.credits.remaining} credits left</span>
              <Button onClick={save} disabled={saving || !draft.title.trim() || pickedCount === 0}>
                {saving && <Loader2 className="animate-spin" />}
                {saving ? "Adding…" : `Add goal · ${pickedCount} tasks`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}

/** While AI writes: the goal and each stage appear as soon as they exist. */
function RoadmapProgress({ progress }: { progress: Progress }) {
  return (
    <div className="space-y-3 pt-1" aria-live="polite">
      <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
        <Loader2 className="w-4 h-4 animate-spin text-primary shrink-0" />
        <span className="truncate">{progress.title || "Thinking about your goal…"}</span>
      </div>
      <ul className="space-y-1.5">
        {progress.milestones.map((m, i) => (
          <li key={i} className="flex items-center gap-2 px-3 py-2 rounded-xl border border-border bg-card text-sm animate-fade-in">
            <span className="text-[10px] font-bold text-muted-foreground w-5 shrink-0">{i + 1}</span>
            <span className="flex-1 min-w-0 truncate text-foreground">{m}</span>
            {i < progress.milestones.length - 1 && <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />}
          </li>
        ))}
        <li className="h-9 rounded-xl bg-muted/50 animate-pulse" />
      </ul>
      <p className="text-[11px] text-muted-foreground tabular-nums">
        {progress.tasks > 0 ? `${progress.tasks} daily tasks planned so far…` : "Planning your stages…"}
      </p>
    </div>
  );
}
