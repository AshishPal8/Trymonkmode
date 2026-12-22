"use client";

import React, { useState } from "react";
import { Check, ListPlus, Loader2, Sparkles, Tags, TextQuote } from "lucide-react";
import type { NoteAssist } from "@/lib/types";
import { aiApi, apiErrorMessage } from "@/lib/api";
import { getTodayDateString } from "@/lib/utils";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { useTaskStore } from "@/stores/taskStore";
import { toast } from "@/components/ui/toast";

interface NoteAssistBoxProps {
  noteId: string;
  /** Put text at the top of the note being edited. */
  onPrepend: (text: string) => void;
  /** Leave out to hide the "add tags" suggestion. */
  onAddTags?: (tags: string[]) => void;
}

/** Inside the note editor: AI summary, key points, to-dos (→ tasks) and tags. */
export function NoteAssistBox({ noteId, onPrepend, onAddTags }: NoteAssistBoxProps) {
  const [result, setResult] = useState<NoteAssist | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Set<string>>(new Set());
  const { me, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const addTask = useTaskStore((s) => s.addTask);
  const cost = featureCost(me, "note_assist");
  const numericId = Number(noteId);

  if (!Number.isInteger(numericId) || numericId <= 0) return null; // not saved yet

  const run = async () => {
    const c = me?.credits;
    if (c && cost && c.remaining < cost.credits) {
      if (c.isTrial) openUpgrade("You've used your free AI credits. Upgrade for 300 every month.");
      else toast.error("Out of AI credits this month.");
      return;
    }
    setBusy(true);
    try {
      const res = await aiApi.noteAssist(numericId);
      setResult(res.data.data);
      setCredits(res.data.data.credits);
      setDone(new Set());
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't summarise this note."));
    } finally {
      setBusy(false);
    }
  };

  const mark = (k: string) => setDone(new Set(done).add(k));

  if (!result) {
    return (
      <button
        type="button"
        onClick={run}
        disabled={busy || cost?.enabled === false}
        className="w-full flex items-center justify-center gap-1.5 py-2 rounded-xl border border-dashed border-primary/40 text-xs font-semibold text-primary hover:bg-primary/5 transition cursor-pointer disabled:opacity-50"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
        {busy ? "Reading your note…" : "Summarise & find to-dos"}
        {cost && !busy && <span className="font-normal text-muted-foreground">· {cost.credits} cr · uses the saved note</span>}
      </button>
    );
  }

  return (
    <div className="p-3 rounded-xl border border-primary/30 bg-primary/5 space-y-2.5 text-xs">
      <p className="text-foreground leading-relaxed">{result.summary}</p>
      {result.keyPoints.length > 0 && (
        <ul className="space-y-0.5 text-muted-foreground">
          {result.keyPoints.map((k, i) => (
            <li key={i}>• {k}</li>
          ))}
        </ul>
      )}
      <div className="flex flex-wrap gap-1.5">
        <Chip done={done.has("sum")} icon={<TextQuote className="w-3 h-3" />} onClick={() => { onPrepend(`Summary: ${result.summary}\n\n`); mark("sum"); }}>
          Add summary to note
        </Chip>
        {onAddTags && result.tags.length > 0 && (
          <Chip done={done.has("tags")} icon={<Tags className="w-3 h-3" />} onClick={() => { onAddTags(result.tags); mark("tags"); }}>
            Add tags: {result.tags.map((t) => `#${t}`).join(" ")}
          </Chip>
        )}
        {result.actionItems.length > 0 && (
          <Chip
            done={done.has("todos")}
            icon={<ListPlus className="w-3 h-3" />}
            onClick={() => {
              for (const title of result.actionItems) {
                addTask({ title, priority: "P2", dueDate: getTodayDateString(), category: "Work", tags: ["#FromNote"], subtasks: [], completed: false, quadrant: "notUrgent-important" });
              }
              mark("todos");
            }}
          >
            Add {result.actionItems.length} to-dos as tasks
          </Chip>
        )}
      </div>
      {result.actionItems.length > 0 && (
        <ul className="space-y-0.5 text-foreground">
          {result.actionItems.map((a, i) => (
            <li key={i}>☐ {a}</li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Chip({ children, icon, onClick, done }: { children: React.ReactNode; icon: React.ReactNode; onClick: () => void; done: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={done}
      className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-background border border-border text-[11px] font-semibold text-foreground hover:border-primary/50 transition cursor-pointer disabled:opacity-60 disabled:cursor-default"
    >
      {done ? <Check className="w-3 h-3 text-emerald-500" /> : icon}
      {children}
    </button>
  );
}
