"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, Clock, Loader2, Sparkles } from "lucide-react";
import type { BookmarkItem, OrganizeProposal, ResourceAiNotes } from "@/lib/types";
import { aiApi, apiErrorMessage, bookmarksApi } from "@/lib/api";
import { featureCost, useAiStore } from "@/stores/aiStore";
import { useBillingStore } from "@/stores/billingStore";
import { useUIStore } from "@/stores/uiStore";
import { toast } from "@/components/ui/toast";
import { AskAi } from "@/components/ai/AskAi";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";

function useCreditGate(featureKey: string) {
  const { me, loadMe, setCredits } = useAiStore();
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const cost = featureCost(me, featureKey);
  const check = () => {
    const c = me?.credits;
    if (c && cost && c.remaining < cost.credits) {
      if (c.isTrial) openUpgrade("You've used your free AI credits. Upgrade for 300 every month.");
      else toast.error("Out of AI credits this month.");
      return false;
    }
    return true;
  };
  return { cost, check, loadMe, setCredits };
}

/** On a resource card: AI study notes for the link (made once, saved). */
export function ResourceAiNotesBlock({ bookmark }: { bookmark: BookmarkItem }) {
  const [notes, setNotes] = useState<ResourceAiNotes | null>(bookmark.aiNotes ?? null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const gate = useCreditGate("resource_summary");

  const make = async () => {
    if (!gate.check()) return;
    setBusy(true);
    try {
      const res = await aiApi.resourceSummary(Number(bookmark.id));
      setNotes(res.data.data.aiNotes);
      gate.setCredits(res.data.data.credits);
      setOpen(true);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't read this link."));
    } finally {
      setBusy(false);
    }
  };

  if (!notes) {
    return (
      <button
        type="button"
        onClick={make}
        disabled={busy || gate.cost?.enabled === false}
        className="inline-flex items-center gap-1 text-[11px] font-semibold text-primary hover:underline underline-offset-2 cursor-pointer disabled:opacity-50"
      >
        {busy ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
        {busy ? "Reading the link…" : "AI study notes"}
        {gate.cost && !busy && <span className="font-normal text-muted-foreground">· {gate.cost.credits} cr</span>}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-primary/20 bg-primary/5 text-xs">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 cursor-pointer">
        <span className="inline-flex items-center gap-1 font-semibold text-foreground">
          <Sparkles className="w-3 h-3 text-primary" /> AI study notes
          {notes.readTimeMinutes && (
            <span className="font-normal text-muted-foreground inline-flex items-center gap-0.5">
              · <Clock className="w-3 h-3" /> {notes.readTimeMinutes} min
            </span>
          )}
        </span>
        <ChevronDown className={`w-3.5 h-3.5 text-muted-foreground transition ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="px-2.5 pb-2.5 space-y-2">
          <p className="text-foreground leading-relaxed">{notes.summary}</p>
          {notes.keyPoints.length > 0 && (
            <ul className="space-y-0.5 text-muted-foreground">
              {notes.keyPoints.map((k, i) => (
                <li key={i}>• {k}</li>
              ))}
            </ul>
          )}
          {notes.learningNotes.length > 0 && (
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground mb-0.5">Remember / try</p>
              <ul className="space-y-0.5 text-foreground">
                {notes.learningNotes.map((k, i) => (
                  <li key={i}>→ {k}</li>
                ))}
              </ul>
            </div>
          )}
          {!notes.readTheLink && <p className="text-[10px] text-muted-foreground">AI couldn&apos;t open the page, so this is based on the title.</p>}
        </div>
      )}
    </div>
  );
}

/** Resources header → "Organize": category + tags for every resource, reviewed before applying. */
/** A saved resource named in an AI answer, as a link. Only the user's own links, and only web ones. */
function ResourceRef({ bookmark }: { bookmark?: BookmarkItem }) {
  if (!bookmark) return null;
  const web = /^https?:\/\//i.test(bookmark.url);
  const label = bookmark.title || bookmark.url;
  return web ? (
    <a href={bookmark.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline underline-offset-2">
      {label}
    </a>
  ) : (
    <span className="font-semibold">{label}</span>
  );
}

export function OrganizeResourcesModal({ isOpen, onClose, bookmarks }: { isOpen: boolean; onClose: () => void; bookmarks: BookmarkItem[] }) {
  const [data, setData] = useState<OrganizeProposal | null>(null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [picked, setPicked] = useState<Record<number, boolean>>({});
  const gate = useCreditGate("resources_organize");
  const loadModuleData = useUIStore((s) => s.loadModuleData);
  const { loadMe } = gate;

  useEffect(() => {
    if (isOpen) loadMe();
  }, [isOpen, loadMe]);

  if (!isOpen) return null;
  const isPicked = (id: number) => picked[id] ?? true;

  const run = async () => {
    if (!gate.check()) return;
    setBusy(true);
    try {
      const res = await aiApi.organizeResources();
      setData(res.data.data);
      gate.setCredits(res.data.data.credits);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't organise right now."));
    } finally {
      setBusy(false);
    }
  };

  const apply = async () => {
    if (!data) return;
    const chosen = data.changes.filter((c) => isPicked(c.id));
    setSaving(true);
    try {
      await Promise.all(chosen.map((c) => bookmarksApi.updateBookmark(c.id, { category: c.to.category, tags: c.to.tags })));
      await loadModuleData("bookmarks", true);
      toast.success(`${chosen.length} resources organised.`);
      setData(null);
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't update some resources."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen onClose={() => !busy && !saving && onClose()} title="Organise resources" description="Ask about your saved links, or let AI tag and sort them." icon={<Sparkles className="w-4 h-4" />} maxWidth="lg">
      {!data ? (
        <div className="space-y-3 pt-1">
          <p className="text-sm text-muted-foreground">
            {bookmarks.length} saved resources. AI looks at each title and link, fixes the category and adds topic tags (like #react, #dsa) so they&apos;re easy to find. You review before anything changes.
          </p>
          <div className="flex justify-end">
            <Button onClick={run} disabled={busy || bookmarks.length < 2 || gate.cost?.enabled === false}>
              {busy ? <Loader2 className="animate-spin" /> : <Sparkles />}
              {busy ? "Sorting…" : "Organise"}
              {gate.cost && !busy && <span className="font-normal opacity-70">· {gate.cost.credits} cr</span>}
            </Button>
          </div>
          <AskAi
            topic="resources"
            placeholder="Find or organise… e.g. what do I have on React hooks?"
            suggestions={["What should I study first?", "Find my DSA resources", "Group these into a study plan"]}
            renderRef={(id) => <ResourceRef bookmark={bookmarks.find((b) => Number(b.id) === id)} />}
          />
        </div>
      ) : data.changes.length === 0 ? (
        <p className="text-sm text-muted-foreground py-4">Checked {data.checked}. Everything is already well organised. 👌</p>
      ) : (
        <div className="space-y-3 pt-1">
          <ul className="space-y-1.5 max-h-[52vh] overflow-y-auto pr-1">
            {data.changes.map((c) => (
              <li key={c.id} className={`flex items-center gap-2.5 p-2.5 rounded-xl border border-border bg-card ${isPicked(c.id) ? "" : "opacity-50"}`}>
                <input type="checkbox" checked={isPicked(c.id)} onChange={() => setPicked({ ...picked, [c.id]: !isPicked(c.id) })} className="accent-primary shrink-0" aria-label={`Apply to ${c.title}`} />
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-foreground truncate">{c.title}</p>
                  <p className="text-[11px] text-muted-foreground truncate">
                    {c.from.category !== c.to.category && (
                      <>
                        {c.from.category} <ArrowRight className="inline w-3 h-3" aria-hidden /> <span className="font-semibold text-foreground">{c.to.category}</span> ·{" "}
                      </>
                    )}
                    {c.to.tags.map((t) => `#${t}`).join(" ")}
                  </p>
                </div>
              </li>
            ))}
          </ul>
          <div className="flex items-center justify-between gap-2 pt-2 border-t border-border/60">
            <span className="text-[11px] text-muted-foreground">{data.credits.remaining} credits left</span>
            <Button onClick={apply} disabled={saving || !data.changes.some((c) => isPicked(c.id))}>
              {saving && <Loader2 className="animate-spin" />} Apply {data.changes.filter((c) => isPicked(c.id)).length}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

