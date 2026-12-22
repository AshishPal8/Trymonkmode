"use client";

import React, { useEffect, useState } from "react";
import { ArrowLeft, ArrowRight, Loader2, Lock, Sparkles, Trash2 } from "lucide-react";
import type { MatrixProposal, Quadrant, RescheduleProposal } from "@/lib/types";
import { aiApi, apiErrorMessage, tasksApi } from "@/lib/api";
import { formatDatePretty } from "@/lib/utils";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { useUIStore } from "@/stores/uiStore";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

const short = (ymd: string) => formatDatePretty(ymd).replace(/,? \d{4}$/, "");

export const QUADRANT_LABEL: Record<Quadrant, string> = {
  "urgent-important": "Do first",
  "notUrgent-important": "Schedule",
  "urgent-notImportant": "Delegate",
  "notUrgent-notImportant": "Drop",
};

/** Runs an AI proposal call once the modal opens, with the usual credit/upgrade handling. */
function useAiProposal<T extends { credits: unknown }>(isOpen: boolean, featureKey: string, run: () => Promise<{ data: { data: T } }>) {
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const [data, setData] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) loadMe();
  }, [isOpen, loadMe]);

  const cost = featureCost(me, featureKey);
  const credits = me?.credits;
  const notEnough = !!credits && !!cost && credits.remaining < cost.credits;

  const start = async () => {
    if (notEnough) {
      if (credits?.isTrial) openUpgrade("You've used your free AI credits. Upgrade for 300 every month.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await run();
      setData(res.data.data);
      setCredits(res.data.data.credits as never);
    } catch (err) {
      setError(apiErrorMessage(err, "AI couldn't do that right now. Try again."));
    } finally {
      setBusy(false);
    }
  };
  return { data, setData, busy, error, start, cost, credits, notEnough };
}

function StartPanel({ text, busy, error, onStart, cost, notEnough, isTrial, children }: { text: string; busy: boolean; error: string | null; onStart: () => void; cost?: { credits: number; enabled: boolean }; notEnough: boolean; isTrial?: boolean; children?: React.ReactNode }) {
  return (
    <div className="space-y-3 pt-1">
      <p className="text-sm text-muted-foreground">{text}</p>
      {children}
      {error && <p className="text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="flex justify-end">
        <Button onClick={onStart} disabled={busy || cost?.enabled === false || (notEnough && !isTrial)}>
          {busy ? <Loader2 className="animate-spin" /> : notEnough ? <Lock /> : <Sparkles />}
          {busy ? "Thinking…" : notEnough ? (isTrial ? "Upgrade for more credits" : "Out of credits") : "Ask AI"}
          {cost && !busy && !notEnough && <span className="font-normal opacity-70">· {cost.credits} cr</span>}
        </Button>
      </div>
    </div>
  );
}

// ─── Smart reschedule ────────────────────────────────────────────────────────

export function RescheduleModal({ isOpen, onClose, overdueCount }: { isOpen: boolean; onClose: () => void; overdueCount: number }) {
  const ai = useAiProposal<RescheduleProposal>(isOpen, "task_reschedule", () => aiApi.rescheduleOverdue());
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [dates, setDates] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState(false);
  const loadModuleData = useUIStore((s) => s.loadModuleData);

  if (!isOpen) return null;
  const p = ai.data;
  const isPicked = (id: number) => picked[id] ?? true;
  const dateOf = (m: RescheduleProposal["moves"][number]) => dates[m.taskId] ?? m.newDate ?? "";

  const apply = async () => {
    if (!p) return;
    setSaving(true);
    try {
      const moves = p.moves.filter((m) => isPicked(m.taskId) && m.action === "move" && dateOf(m));
      const drops = p.moves.filter((m) => isPicked(m.taskId) && m.action === "drop");
      if (moves.length) await tasksApi.bulk({ create: [], schedule: moves.map((m) => ({ id: m.taskId, dueDate: dateOf(m) })) });
      // Wait for the deletes, so the reload below doesn't bring them back.
      await Promise.all(drops.map((d) => tasksApi.deleteTask(d.taskId)));
      await loadModuleData("tasks", true);
      toast.success(`${moves.length} moved${drops.length ? `, ${drops.length} removed` : ""}.`);
      ai.setData(null);
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't update your tasks."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={() => !ai.busy && !saving && onClose()} title="Reschedule overdue tasks" description="AI spreads them over the next week, based on how full each day is." icon={<Sparkles className="w-4 h-4" />} maxWidth="lg">
      {!p ? (
        <StartPanel
          text={`You have ${overdueCount} overdue ${overdueCount === 1 ? "task" : "tasks"}. AI will look at your next 7 days and how much you usually finish, then suggest a realistic new day for each.`}
          busy={ai.busy}
          error={ai.error}
          onStart={ai.start}
          cost={ai.cost}
          notEnough={ai.notEnough}
          isTrial={ai.credits?.isTrial}
        />
      ) : (
        <div className="space-y-3 pt-1">
          {p.summary && <p className="text-sm text-foreground rounded-xl border border-primary/30 bg-primary/5 px-3 py-2">💡 {p.summary}</p>}
          <p className="text-[11px] text-muted-foreground">You usually finish about {p.capacity} tasks a day, so no day gets more than that.</p>
          <ul className="space-y-1.5 max-h-[50vh] overflow-y-auto pr-1">
            {p.moves.map((m) => (
              <li key={m.taskId} className={`flex items-center gap-2.5 p-2.5 rounded-xl border border-border bg-card ${isPicked(m.taskId) ? "" : "opacity-50"}`}>
                <input type="checkbox" checked={isPicked(m.taskId)} onChange={() => setPicked({ ...picked, [m.taskId]: !isPicked(m.taskId) })} className="accent-primary shrink-0" aria-label={`Include ${m.title}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{m.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    was {short(m.wasDue)} · {m.reason}
                  </p>
                </div>
                {m.action === "move" ? (
                  <span className="flex items-center gap-1 shrink-0">
                    <ArrowRight className="w-3 h-3 text-muted-foreground" aria-hidden />
                    <input
                      type="date"
                      value={dateOf(m)}
                      min={p.days[0]}
                      onChange={(e) => e.target.value && setDates({ ...dates, [m.taskId]: e.target.value })}
                      className="bg-muted/60 rounded-lg px-1.5 py-1 text-[11px] text-foreground"
                      aria-label="New date"
                    />
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-rose-500/10 text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 shrink-0">
                    <Trash2 className="w-3 h-3" /> Remove
                  </span>
                )}
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
            <span className="text-[11px] text-muted-foreground">{p.credits.remaining} credits left</span>
            <Button onClick={apply} disabled={saving || !p.moves.some((m) => isPicked(m.taskId))}>
              {saving && <Loader2 className="animate-spin" />} Apply changes
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

// ─── Matrix sort ─────────────────────────────────────────────────────────────

export function MatrixSortModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [note, setNote] = useState("");
  const ai = useAiProposal<MatrixProposal>(isOpen, "matrix_sort", () => aiApi.sortMatrix(note.trim() || undefined));
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const [saving, setSaving] = useState(false);
  const loadModuleData = useUIStore((s) => s.loadModuleData);

  if (!isOpen) return null;
  const p = ai.data;
  const isPicked = (id: number) => picked[id] ?? true;

  const apply = async () => {
    if (!p) return;
    const chosen = p.changes.filter((c) => isPicked(c.taskId));
    setSaving(true);
    try {
      await tasksApi.bulk({ create: [], schedule: chosen.map((c) => ({ id: c.taskId, quadrant: c.to.quadrant, priority: c.to.priority })) });
      await loadModuleData("tasks", true);
      toast.success(`${chosen.length} ${chosen.length === 1 ? "task" : "tasks"} re-sorted.`);
      ai.setData(null);
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't update your tasks."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={() => !ai.busy && !saving && onClose()} title="Sort my matrix" description="AI checks each open task's urgency and importance." icon={<Sparkles className="w-4 h-4" />} maxWidth="lg">
      {!p ? (
        <StartPanel
          text="AI looks at each open task's deadline, whether it's part of a goal and what it is, then suggests the right quadrant. You choose what to apply."
          busy={ai.busy}
          error={ai.error}
          onStart={ai.start}
          cost={ai.cost}
          notEnough={ai.notEnough}
          isTrial={ai.credits?.isTrial}
        >
          <div className="space-y-1.5">
            <label htmlFor="matrix-note" className="text-xs font-semibold text-muted-foreground">
              Anything AI should know? <span className="font-normal">(optional)</span>
            </label>
            <textarea
              id="matrix-note"
              rows={2}
              value={note}
              maxLength={500}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Exam on Friday, so study tasks come first · Client work matters most this week"
              className="w-full px-3.5 py-2.5 rounded-xl bg-muted/50 border border-border text-sm focus:outline-none focus:ring-2 focus:ring-primary text-foreground resize-none"
            />
          </div>
        </StartPanel>
      ) : p.changes.length === 0 ? (
        <div className="space-y-3 py-2">
          <p className="text-sm text-muted-foreground">Checked {p.checked} tasks. Your matrix already looks right. 👌</p>
          <Button variant="outline" size="sm" onClick={() => ai.setData(null)}>
            <ArrowLeft /> Add a note and sort again
          </Button>
        </div>
      ) : (
        <div className="space-y-3 pt-1">
          {p.tip && <p className="text-sm text-foreground rounded-xl border border-primary/30 bg-primary/5 px-3 py-2">💡 {p.tip}</p>}
          <ul className="space-y-1.5 max-h-[50vh] overflow-y-auto pr-1">
            {p.changes.map((c) => (
              <li key={c.taskId} className={`flex items-center gap-2.5 p-2.5 rounded-xl border border-border bg-card ${isPicked(c.taskId) ? "" : "opacity-50"}`}>
                <input type="checkbox" checked={isPicked(c.taskId)} onChange={() => setPicked({ ...picked, [c.taskId]: !isPicked(c.taskId) })} className="accent-primary shrink-0" aria-label={`Apply to ${c.title}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{c.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{c.reason}</p>
                </div>
                <span className="text-[10px] text-muted-foreground shrink-0 text-right">
                  {QUADRANT_LABEL[c.from.quadrant]} <ArrowRight className="inline w-3 h-3" aria-hidden />{" "}
                  <span className="font-bold text-foreground">{QUADRANT_LABEL[c.to.quadrant]}</span> · {c.to.priority}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
            <Button variant="ghost" size="sm" onClick={() => ai.setData(null)} disabled={saving}>
              <ArrowLeft /> Change note
            </Button>
            <span className="text-[11px] text-muted-foreground hidden sm:inline">Checked {p.checked} tasks · {p.credits.remaining} credits left</span>
            <Button onClick={apply} disabled={saving || !p.changes.some((c) => isPicked(c.taskId))}>
              {saving && <Loader2 className="animate-spin" />} Apply {p.changes.filter((c) => isPicked(c.taskId)).length}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
