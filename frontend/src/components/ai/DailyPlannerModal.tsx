"use client";

import React, { useState } from "react";
import { ArrowLeft, CalendarClock, Coffee, Loader2, Lock, Sparkles } from "lucide-react";
import type { DayPlan, PlanBlock } from "@/lib/types";
import { aiApi, apiErrorMessage, tasksApi } from "@/lib/api";
import { getTodayDateString } from "@/lib/utils";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useUIStore } from "@/stores/uiStore";
import { useBillingStore } from "@/stores/billingStore";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";

type Day = "today" | "tomorrow";
type EditableBlock = PlanBlock & { key: string; picked: boolean };

const PLACEHOLDER =
  "Office 10 se 6. 2 ghante DSA padhna hai, 1 ghanta gym, side project pe kaam, aur raat ko 20 pages padhna.";

const addDay = (ymd: string, n: number) => {
  const [y, m, d] = ymd.split("-").map(Number);
  const date = new Date(y, m - 1, d + n);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** Moves a block to a new start time, keeping its length. */
const moveTo = (b: PlanBlock, start: string) => ({ start, end: hhmm(Math.min(23 * 60 + 59, mins(start) + mins(b.end) - mins(b.start))) });

/** "18:30" in the user's clock style (6:30 PM or 18:30), like the time picker. */
const clock = (t: string) =>
  new Date(2000, 0, 1, Number(t.slice(0, 2)), Number(t.slice(3, 5))).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });

const isSaveable = (b: PlanBlock) => b.type === "new_task" || b.type === "existing_task";

const TYPE_BADGE: Record<PlanBlock["type"], { label: string; className: string }> = {
  new_task: { label: "New", className: "bg-primary/10 text-primary" },
  existing_task: { label: "Your task", className: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" },
  break: { label: "Break", className: "bg-muted text-muted-foreground" },
  commitment: { label: "Fixed", className: "bg-muted text-muted-foreground" },
};

/** "Plan my day": describe your day → AI proposes time blocks → edit → save as tasks. */
export function DailyPlannerModal() {
  const { isPlannerOpen, closePlanner, me, setCredits } = useAiStore();
  const loadModuleData = useUIStore((s) => s.loadModuleData);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);

  const [day, setDay] = useState<Day>("today");
  const [text, setText] = useState("");
  const [dayStart, setDayStart] = useState("08:00");
  const [dayEnd, setDayEnd] = useState("22:00");
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [plan, setPlan] = useState<(Omit<DayPlan, "blocks"> & { blocks: EditableBlock[] }) | null>(null);

  if (!isPlannerOpen) return null;

  const cost = featureCost(me, "daily_planner");
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;
  const maxChars = me?.maxInputChars ?? 4000;

  const close = () => {
    if (busy || saving) return;
    closePlanner();
  };

  const makePlan = async () => {
    if (text.trim().length < 5) return toast.error("Tell the planner a bit about your day.");
    setBusy(true);
    try {
      const date = day === "today" ? getTodayDateString() : addDay(getTodayDateString(), 1);
      const res = await aiApi.planDay({ text: text.trim(), date, dayStart, dayEnd });
      const data: DayPlan = res.data.data;
      setCredits(data.credits);
      if (data.blocks.length === 0) {
        toast.info("Couldn't fit anything in. Try a longer day or fewer things.");
        return;
      }
      setPlan({ ...data, blocks: data.blocks.map((b, i) => ({ ...b, key: `${i}-${b.start}`, picked: isSaveable(b) })) });
    } catch (err) {
      toast.error(apiErrorMessage(err, "The planner couldn't make a plan. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const updateBlock = (key: string, patch: Partial<EditableBlock>) =>
    plan && setPlan({ ...plan, blocks: plan.blocks.map((b) => (b.key === key ? { ...b, ...patch } : b)) });

  const picked = plan?.blocks.filter((b) => b.picked && isSaveable(b) && b.title.trim()) ?? [];

  const save = async () => {
    if (!plan || picked.length === 0) return;
    setSaving(true);
    try {
      const res = await tasksApi.bulk({
        create: picked
          .filter((b) => b.type === "new_task")
          .map((b) => ({
            title: b.title.trim(),
            description: `Planned ${b.start}–${b.end}`,
            priority: b.priority,
            quadrant: b.priority === "P1" ? "urgent-important" : "notUrgent-important",
            dueDate: plan.date,
            dueTime: b.start,
            tags: ["#Planned"],
          })),
        schedule: picked
          .filter((b) => b.type === "existing_task" && b.existingTaskId)
          .map((b) => ({ id: b.existingTaskId!, dueDate: plan.date, dueTime: b.start })),
      });
      toast.success(res.data.message);
      await loadModuleData("tasks", true);
      setPlan(null);
      setText("");
      closePlanner();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save the plan."));
    } finally {
      setSaving(false);
    }
  };

  // Calendar events and plan blocks together, in time order.
  const timeline = plan
    ? [
        ...plan.busy.map((e) => ({ kind: "busy" as const, key: `busy-${e.start}-${e.title}`, start: e.start, end: e.end, title: e.title })),
        ...plan.blocks.map((b) => ({ kind: "block" as const, ...b })),
      ].sort((a, b) => a.start.localeCompare(b.start))
    : [];

  return (
    <Modal
      isOpen
      onClose={close}
      title="Plan my day"
      description={plan ? "Edit anything, untick what you don't want, then add it to your day." : "Tell it about your day in your own words, Hinglish works too."}
      icon={<Sparkles className="w-4 h-4" />}
      maxWidth="lg"
    >
      {!plan ? (
        <div className="space-y-3.5 pt-1">
          <SegmentedTabs
            value={day}
            onChange={setDay}
            options={[
              { value: "today", label: "Today" },
              { value: "tomorrow", label: "Tomorrow" },
            ]}
            className="w-full"
          />
          <div>
            <textarea
              rows={5}
              value={text}
              maxLength={maxChars}
              onChange={(e) => setText(e.target.value)}
              placeholder={PLACEHOLDER}
              className="w-full px-3.5 py-2.5 rounded-xl bg-muted/50 border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary text-foreground resize-none"
              autoFocus
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              Your calendar and open tasks are included automatically, so you don&apos;t need to list them.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Day starts</label>
              <Input type="time" value={dayStart} onChange={(e) => setDayStart(e.target.value)} />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground mb-1">Day ends</label>
              <Input type="time" value={dayEnd} onChange={(e) => setDayEnd(e.target.value)} />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 pt-2 border-t border-border/60">
            <p className="text-[11px] text-muted-foreground">
              {cost && credits ? `Uses ${cost.credits} credits · ${credits.remaining} left` : ""}
            </p>
            {notEnough ? (
              <Button onClick={() => (credits?.isTrial ? openUpgrade("You've used your free AI credits. Upgrade for 300 every month.") : undefined)} disabled={!credits?.isTrial}>
                <Lock /> {credits?.isTrial ? "Upgrade for more credits" : "Out of credits this month"}
              </Button>
            ) : (
              <Button onClick={makePlan} disabled={busy || cost?.enabled === false}>
                {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
                {busy ? "Planning your day…" : cost?.enabled === false ? "Planner is switched off" : "Make my plan"}
              </Button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {plan.summary && (
            <p className="text-sm text-foreground rounded-xl border border-primary/30 bg-primary/5 px-3 py-2">💡 {plan.summary}</p>
          )}

          <ul className="space-y-1.5 max-h-[50vh] overflow-y-auto pr-1">
            {timeline.map((item) =>
              item.kind === "busy" ? (
                <li key={item.key} className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl bg-muted/40 text-xs text-muted-foreground">
                  <CalendarClock className="w-3.5 h-3.5 shrink-0" />
                  <span className="w-[150px] shrink-0 tabular-nums">
                    {clock(item.start)} – {clock(item.end)}
                  </span>
                  <span className="truncate">{item.title}</span>
                  <span className="ml-auto text-[10px] font-bold uppercase">Calendar</span>
                </li>
              ) : (
                <li
                  key={item.key}
                  className={`flex items-center gap-2.5 px-2.5 py-2 rounded-xl border ${
                    isSaveable(item) ? (item.picked ? "border-border bg-card" : "border-border/50 bg-card opacity-50") : "border-transparent bg-muted/40"
                  }`}
                >
                  {isSaveable(item) ? (
                    <input
                      type="checkbox"
                      checked={item.picked}
                      onChange={() => updateBlock(item.key, { picked: !item.picked })}
                      className="accent-primary shrink-0"
                      aria-label={`Include ${item.title}`}
                    />
                  ) : (
                    <Coffee className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  )}
                  <div className="flex items-center gap-1 shrink-0">
                    {isSaveable(item) ? (
                      <input
                        type="time"
                        value={item.start}
                        onChange={(e) => e.target.value && updateBlock(item.key, moveTo(item, e.target.value))}
                        className="bg-transparent text-xs tabular-nums text-foreground w-[100px] focus:outline-none"
                        aria-label="Start time"
                      />
                    ) : (
                      <span className="text-xs tabular-nums text-muted-foreground w-[100px]">{clock(item.start)}</span>
                    )}
                    <span className="text-[11px] text-muted-foreground tabular-nums whitespace-nowrap">– {clock(item.end)}</span>
                  </div>
                  {isSaveable(item) ? (
                    <input
                      value={item.title}
                      onChange={(e) => updateBlock(item.key, { title: e.target.value })}
                      className="flex-1 min-w-0 bg-transparent text-xs text-foreground focus:outline-none"
                      aria-label="Task title"
                    />
                  ) : (
                    <span className="flex-1 min-w-0 truncate text-xs text-muted-foreground">{item.title}</span>
                  )}
                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md shrink-0 ${TYPE_BADGE[item.type].className}`}>
                    {item.type === "existing_task" ? TYPE_BADGE.existing_task.label : TYPE_BADGE[item.type].label}
                  </span>
                  {isSaveable(item) && <span className="text-[10px] font-semibold text-muted-foreground shrink-0">{item.priority}</span>}
                </li>
              ),
            )}
          </ul>

          {plan.notScheduled.length > 0 && (
            <div className="text-xs space-y-1">
              <p className="font-semibold text-muted-foreground">Didn&apos;t fit</p>
              <ul className="space-y-0.5 text-muted-foreground">
                {plan.notScheduled.map((n, i) => (
                  <li key={i}>
                    • <span className="text-foreground">{n.title}</span> · {n.reason}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
            <Button variant="outline" onClick={() => setPlan(null)} disabled={saving}>
              <ArrowLeft /> Change
            </Button>
            <div className="flex items-center gap-3">
              <span className="text-[11px] text-muted-foreground hidden sm:inline">{plan.credits.remaining} credits left</span>
              <Button onClick={save} disabled={saving || picked.length === 0}>
                {saving ? <Loader2 className="animate-spin" /> : null}
                {saving ? "Saving…" : `Add ${picked.length} to my day`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
}
