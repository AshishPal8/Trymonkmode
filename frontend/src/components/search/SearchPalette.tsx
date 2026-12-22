"use client";

import React, { useEffect, useRef, useState } from "react";
import { BookOpen, Calendar, CheckSquare, Crown, FileText, IndianRupee, Link2, Loader2, Search, Target } from "lucide-react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { searchApi } from "@/lib/api";
import { useUIStore } from "@/stores/uiStore";
import type { ActiveModuleId } from "@/lib/types";
import { useBillingStore } from "@/stores/billingStore";

type Result = { kind: string; module: string; id: number; title: string; subtitle: string; snippet: string };

const ICON: Record<string, React.ReactNode> = {
  task: <CheckSquare className="w-4 h-4" />,
  goal: <Target className="w-4 h-4" />,
  note: <FileText className="w-4 h-4" />,
  journal: <BookOpen className="w-4 h-4" />,
  resource: <Link2 className="w-4 h-4" />,
  money: <IndianRupee className="w-4 h-4" />,
  event: <Calendar className="w-4 h-4" />,
};

/** ⌘K / Ctrl+K search across the app. */
export function SearchPalette({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<Result[]>([]);
  const [proHidden, setProHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [active, setActive] = useState(0);
  const setActiveModule = useUIStore((s) => s.setActiveModule);
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const seq = useRef(0);

  // Search as you type (after a short pause); stale answers are ignored.
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const id = ++seq.current;
    const t = setTimeout(() => {
      setBusy(true);
      searchApi
        .search(term)
        .then((res) => {
          if (id !== seq.current) return;
          setResults(res.data.data.results);
          setProHidden(res.data.data.proOnlyHidden);
          setActive(0);
        })
        .catch(() => {})
        .finally(() => id === seq.current && setBusy(false));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  const shown = q.trim().length < 2 ? [] : results;

  const go = (r: Result) => {
    setActiveModule(r.module as ActiveModuleId);
    onOpenChange(false);
    setQ("");
  };

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm" />
        <DialogPrimitive.Content
          className="fixed left-1/2 top-[12vh] z-50 w-[94%] max-w-xl -translate-x-1/2 rounded-2xl border border-border bg-popover shadow-2xl outline-none overflow-hidden"
          aria-describedby={undefined}
        >
          <DialogPrimitive.Title className="sr-only">Search</DialogPrimitive.Title>
          <div className="flex items-center gap-2 px-4 border-b border-border">
            {busy ? <Loader2 className="w-4 h-4 text-muted-foreground animate-spin" /> : <Search className="w-4 h-4 text-muted-foreground" />}
            <input
              autoFocus
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown") {
                  e.preventDefault();
                  setActive((a) => Math.min(shown.length - 1, a + 1));
                } else if (e.key === "ArrowUp") {
                  e.preventDefault();
                  setActive((a) => Math.max(0, a - 1));
                } else if (e.key === "Enter" && shown[active]) {
                  go(shown[active]);
                }
              }}
              placeholder="Search tasks, goals, notes, journal, money…"
              className="flex-1 bg-transparent py-3.5 text-sm text-foreground placeholder:text-muted-foreground/70 focus:outline-none"
              aria-label="Search"
            />
            <kbd className="text-[10px] font-bold text-muted-foreground bg-muted border border-border rounded px-1.5 py-0.5">Esc</kbd>
          </div>

          <div className="max-h-[55vh] overflow-y-auto">
            {q.trim().length < 2 ? (
              <p className="px-4 py-6 text-xs text-muted-foreground text-center">Type at least 2 letters.</p>
            ) : shown.length === 0 && !busy ? (
              <p className="px-4 py-6 text-xs text-muted-foreground text-center">Nothing found for “{q.trim()}”.</p>
            ) : (
              <ul role="listbox" aria-label="Results" className="py-1.5">
                {shown.map((r, i) => (
                  <li key={`${r.kind}-${r.id}`} role="option" aria-selected={i === active}>
                    <button
                      type="button"
                      onMouseEnter={() => setActive(i)}
                      onClick={() => go(r)}
                      className={`w-full flex items-start gap-3 px-4 py-2 text-left cursor-pointer ${i === active ? "bg-muted" : ""}`}
                    >
                      <span className="mt-0.5 text-primary shrink-0">{ICON[r.kind]}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm text-foreground truncate">{r.title}</span>
                        <span className="block text-[11px] text-muted-foreground truncate">
                          {r.subtitle}
                          {r.snippet && ` · ${r.snippet}`}
                        </span>
                      </span>
                      <span className="text-[10px] uppercase font-bold text-muted-foreground shrink-0 mt-1">{r.kind}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {proHidden && (
            <button
              type="button"
              onClick={() => {
                onOpenChange(false);
                openUpgrade("Search your journal, resources, money and calendar with Monk Pro.");
              }}
              className="w-full flex items-center justify-center gap-1.5 px-4 py-2.5 border-t border-border text-[11px] font-semibold text-primary hover:bg-muted/60 cursor-pointer"
            >
              <Crown className="w-3 h-3" /> Also search journal, resources, money and calendar with Pro
            </button>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
