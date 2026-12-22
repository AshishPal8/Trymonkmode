"use client";

import React, { useState } from "react";
import { Check, Loader2, Plus, Sparkles, X } from "lucide-react";
import type { AiBreakdown, Subtask } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { useAiStore, featureCost } from "@/stores/aiStore";
import { toast } from "@/components/ui/toast";
import { Input } from "@/components/ui/input";

const newId = (i = 0) => `s-${Date.now()}-${i}`;

interface SubtaskEditorProps {
  title: string;
  description: string;
  subtasks: Subtask[];
  onChange: (subtasks: Subtask[]) => void;
}

/** Subtasks inside the task form, with "Break down with AI" (suggestions are reviewed before adding). */
export function SubtaskEditor({ title, description, subtasks, onChange }: SubtaskEditorProps) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [suggestion, setSuggestion] = useState<(AiBreakdown & { picked: boolean[] }) | null>(null);
  const me = useAiStore((s) => s.me);
  const loadMe = useAiStore((s) => s.loadMe);
  const setCredits = useAiStore((s) => s.setCredits);
  const cost = featureCost(me, "task_breakdown");

  React.useEffect(() => {
    loadMe();
  }, [loadMe]);

  const add = () => {
    const t = draft.trim();
    if (!t) return;
    onChange([...subtasks, { id: newId(), title: t.slice(0, 255), completed: false }]);
    setDraft("");
  };

  const breakDown = async () => {
    if (!title.trim()) return toast.error("Add a task title first.");
    setBusy(true);
    try {
      const res = await aiApi.breakdown({
        title: title.trim(),
        description: description.trim() || undefined,
        existing: subtasks.map((s) => s.title),
      });
      const data: AiBreakdown = res.data.data;
      setCredits(data.credits);
      if (data.steps.length === 0) toast.info("Nothing new to add. Your steps already cover it.");
      else setSuggestion({ ...data, picked: data.steps.map(() => true) });
    } catch (err) {
      toast.error(apiErrorMessage(err, "AI couldn't break this down. Try again."));
    } finally {
      setBusy(false);
    }
  };

  const addPicked = () => {
    if (!suggestion) return;
    const picked = suggestion.steps.filter((_, i) => suggestion.picked[i]);
    onChange([
      ...subtasks,
      ...picked.map((s, i) => ({ id: newId(i), title: `${s.title} (${s.minutes}m)`, completed: false })),
    ]);
    setSuggestion(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-muted-foreground">
          Subtasks {subtasks.length > 0 && `(${subtasks.filter((s) => s.completed).length}/${subtasks.length})`}
        </label>
        <button
          type="button"
          onClick={breakDown}
          disabled={busy || cost?.enabled === false}
          className="text-[11px] font-semibold text-primary hover:bg-primary/10 px-2 py-1 rounded-lg flex items-center gap-1 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          title={cost?.enabled === false ? "AI is switched off right now" : undefined}
        >
          {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
          {busy ? "Thinking…" : "Break down with AI"}
          {cost && !busy && <span className="font-normal text-muted-foreground">· {cost.credits} cr</span>}
        </button>
      </div>

      {subtasks.length > 0 && (
        <ul className="space-y-1">
          {subtasks.map((s) => (
            <li key={s.id} className="flex items-center gap-2 group">
              <button
                type="button"
                onClick={() => onChange(subtasks.map((x) => (x.id === s.id ? { ...x, completed: !x.completed } : x)))}
                className={`w-4 h-4 rounded-md border flex items-center justify-center shrink-0 cursor-pointer ${
                  s.completed ? "bg-primary border-primary text-primary-foreground" : "border-muted-foreground/50"
                }`}
                aria-label={s.completed ? "Mark not done" : "Mark done"}
              >
                {s.completed && <Check className="w-3 h-3" />}
              </button>
              <input
                value={s.title}
                onChange={(e) => onChange(subtasks.map((x) => (x.id === s.id ? { ...x, title: e.target.value } : x)))}
                className={`flex-1 bg-transparent text-xs focus:outline-none ${s.completed ? "line-through text-muted-foreground" : "text-foreground"}`}
                aria-label="Subtask"
              />
              <button
                type="button"
                onClick={() => onChange(subtasks.filter((x) => x.id !== s.id))}
                className="opacity-60 group-hover:opacity-100 p-0.5 text-muted-foreground hover:text-rose-500 cursor-pointer"
                aria-label="Remove subtask"
              >
                <X className="w-3 h-3" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {suggestion && (
        <div className="p-3 rounded-xl border border-primary/30 bg-primary/5 space-y-2">
          <p className="text-[11px] font-bold text-primary flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Suggested steps. Pick the ones you want.
          </p>
          <ul className="space-y-1">
            {suggestion.steps.map((step, i) => (
              <li key={i}>
                <label className="flex items-start gap-2 text-xs text-foreground cursor-pointer">
                  <input
                    type="checkbox"
                    checked={suggestion.picked[i]}
                    onChange={() =>
                      setSuggestion({ ...suggestion, picked: suggestion.picked.map((p, j) => (j === i ? !p : p)) })
                    }
                    className="mt-0.5 accent-primary"
                  />
                  <span className="flex-1">{step.title}</span>
                  <span className="text-muted-foreground tabular-nums">{step.minutes}m</span>
                </label>
              </li>
            ))}
          </ul>
          {suggestion.tip && <p className="text-[11px] text-muted-foreground">💡 {suggestion.tip}</p>}
          <div className="flex items-center justify-between gap-2 pt-1">
            <span className="text-[10px] text-muted-foreground">{suggestion.credits.remaining} credits left</span>
            <div className="flex gap-1.5">
              <button type="button" onClick={() => setSuggestion(null)} className="text-[11px] px-2 py-1 text-muted-foreground hover:text-foreground cursor-pointer">
                Dismiss
              </button>
              <button
                type="button"
                onClick={addPicked}
                disabled={!suggestion.picked.some(Boolean)}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-primary text-primary-foreground disabled:opacity-50 cursor-pointer"
              >
                Add {suggestion.picked.filter(Boolean).length}
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-2">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              add();
            }
          }}
          placeholder="Add a step…"
        />
        <button
          type="button"
          onClick={add}
          className="px-2.5 rounded-xl border border-border text-muted-foreground hover:text-foreground cursor-pointer"
          aria-label="Add subtask"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
