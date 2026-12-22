"use client";

import React, { useEffect, useState } from "react";
import { Crown, LayoutTemplate, Loader2, Plus, Trash2 } from "lucide-react";
import type { TaskTemplate, TemplateItem } from "@/lib/types";
import { apiErrorMessage, templatesApi } from "@/lib/api";
import { getTodayDateString } from "@/lib/utils";
import { useUserStore } from "@/stores/userStore";
import { useBillingStore } from "@/stores/billingStore";
import { useTaskStore } from "@/stores/taskStore";
import { useUIStore } from "@/stores/uiStore";
import { toast } from "@/components/ui/toast";
import { Modal } from "@/components/ui/modal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Starter = Omit<TaskTemplate, "id" | "timesUsed">;

/**
 * Tasks → Templates (Pro): saved routines applied to a day in one click.
 * New template: one task per line; "09:00 Title" sets a time, "+1 Title" puts it a day later.
 */
export function TemplatesModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const isPro = useUserStore((s) => s.user.planTier) !== "free";
  const openUpgrade = useBillingStore((s) => s.openUpgrade);
  const tasks = useTaskStore((s) => s.tasks);
  const loadModuleData = useUIStore((s) => s.loadModuleData);
  const [mine, setMine] = useState<TaskTemplate[]>([]);
  const [starters, setStarters] = useState<Starter[]>([]);
  const [date, setDate] = useState(getTodayDateString());
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("📋");
  const [lines, setLines] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    templatesApi
      .list()
      .then((res) => {
        setMine(res.data.data.mine);
        setStarters(res.data.data.starters);
      })
      .catch(() => {});
  }, [isOpen]);

  if (!isOpen) return null;

  const gate = () => {
    if (isPro) return true;
    openUpgrade("Templates and routines are part of Monk Pro.");
    return false;
  };

  const apply = async (tpl: TaskTemplate) => {
    if (!gate()) return;
    setBusy(`apply-${tpl.id}`);
    try {
      const res = await templatesApi.apply(tpl.id, date);
      await loadModuleData("tasks", true);
      toast.success(`${tpl.emoji} ${res.data.message}`);
      onClose();
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't add the tasks."));
    } finally {
      setBusy(null);
    }
  };

  const save = async (input: { name: string; emoji: string; items: Partial<TemplateItem>[] }) => {
    if (!gate()) return null;
    const res = await templatesApi.create(input as never);
    const created: TaskTemplate = res.data.data;
    setMine((m) => [created, ...m]);
    return created;
  };

  const applyStarter = async (s: Starter) => {
    if (!gate()) return;
    setBusy(`starter-${s.name}`);
    try {
      const created = await save(s);
      if (created) await apply(created);
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't use this template."));
    } finally {
      setBusy(null);
    }
  };

  const parseLines = (text: string): Partial<TemplateItem>[] =>
    text
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .slice(0, 25)
      .map((l) => {
        let rest = l;
        let dayOffset = 0;
        let dueTime: string | undefined;
        const off = /^\+(\d{1,2})\s+/.exec(rest);
        if (off) {
          dayOffset = Number(off[1]);
          rest = rest.slice(off[0].length);
        }
        const tm = /^([01]\d|2[0-3]):([0-5]\d)\s+/.exec(rest);
        if (tm) {
          dueTime = `${tm[1]}:${tm[2]}`;
          rest = rest.slice(tm[0].length);
        }
        return { title: rest.slice(0, 255), priority: "P2" as const, dayOffset, dueTime, subtasks: [] };
      });

  const fromToday = () => {
    const today = getTodayDateString();
    const list = tasks.filter((t) => t.dueDate === today);
    if (!list.length) return toast.info("No tasks due today to copy.");
    setLines(list.map((t) => `${t.dueTime ? `${t.dueTime} ` : ""}${t.title}`).join("\n"));
    setEditing(true);
  };

  const create = async () => {
    const items = parseLines(lines);
    if (!name.trim() || items.length === 0) return toast.error("Add a name and at least one task.");
    setBusy("create");
    try {
      await save({ name: name.trim(), emoji: emoji.trim() || "📋", items });
      setEditing(false);
      setName("");
      setLines("");
      toast.success("Template saved.");
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't save the template."));
    } finally {
      setBusy(null);
    }
  };

  const remove = async (tpl: TaskTemplate) => {
    try {
      await templatesApi.remove(tpl.id);
      setMine((m) => m.filter((x) => x.id !== tpl.id));
    } catch (err) {
      toast.error(apiErrorMessage(err, "Couldn't delete."));
    }
  };

  const Card = ({ t, onUse, onDelete, busyKey }: { t: Starter & { timesUsed?: number }; onUse: () => void; onDelete?: () => void; busyKey: string }) => (
    <li className="p-3 rounded-xl border border-border bg-card space-y-1.5">
      <div className="flex items-center gap-2">
        <span className="text-lg" aria-hidden>{t.emoji}</span>
        <p className="flex-1 min-w-0 text-sm font-semibold text-foreground truncate">{t.name}</p>
        {onDelete && (
          <button type="button" onClick={onDelete} className="p-1 text-muted-foreground hover:text-rose-500 cursor-pointer" aria-label={`Delete ${t.name}`}>
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
        <Button size="sm" onClick={onUse} disabled={busy !== null}>
          {busy === busyKey ? <Loader2 className="animate-spin" /> : !isPro ? <Crown /> : null} Use
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground line-clamp-2">
        {t.items.map((i) => `${i.dueTime ? `${i.dueTime} ` : ""}${i.title}`).join(" · ")}
      </p>
    </li>
  );

  return (
    <Modal isOpen onClose={() => busy === null && onClose()} title="Templates & routines" description="Add a whole routine to your day in one click." icon={<LayoutTemplate className="w-4 h-4" />} maxWidth="lg">
      <div className="space-y-4 pt-1">
        <div className="flex items-center justify-between gap-3">
          <label className="text-xs font-semibold text-muted-foreground flex items-center gap-2">
            Add to
            <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} className="bg-muted/60 rounded-lg px-2 py-1 text-xs text-foreground" />
          </label>
          {!isPro && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-primary/10 text-primary inline-flex items-center gap-1">
              <Crown className="w-3 h-3" /> Pro
            </span>
          )}
        </div>

        {mine.length > 0 && (
          <section className="space-y-1.5">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Your templates</p>
            <ul className="space-y-1.5">
              {mine.map((t) => (
                <Card key={t.id} t={t} onUse={() => apply(t)} onDelete={() => remove(t)} busyKey={`apply-${t.id}`} />
              ))}
            </ul>
          </section>
        )}

        <section className="space-y-1.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Ready-made</p>
          <ul className="space-y-1.5">
            {starters.map((t) => (
              <Card key={t.name} t={t} onUse={() => applyStarter(t)} busyKey={`starter-${t.name}`} />
            ))}
          </ul>
        </section>

        {editing ? (
          <section className="space-y-2 p-3 rounded-xl border border-border bg-muted/30">
            <div className="flex gap-2">
              <Input value={emoji} onChange={(e) => setEmoji(e.target.value)} className="w-14 text-center" aria-label="Emoji" maxLength={4} />
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Template name, e.g. Gym day" maxLength={80} />
            </div>
            <textarea
              rows={5}
              value={lines}
              onChange={(e) => setLines(e.target.value)}
              placeholder={"One task per line\n07:00 Gym\n09:00 Deep work\n+1 Review notes   (next day)"}
              className="w-full px-3 py-2 rounded-xl bg-background border border-border text-xs text-foreground font-mono focus:outline-none focus:ring-2 focus:ring-primary resize-y"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button size="sm" onClick={create} disabled={busy !== null}>
                {busy === "create" && <Loader2 className="animate-spin" />} Save template
              </Button>
            </div>
          </section>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => gate() && setEditing(true)}>
              <Plus /> New template
            </Button>
            <Button variant="outline" size="sm" onClick={() => gate() && fromToday()}>
              Save today&apos;s tasks as a template
            </Button>
          </div>
        )}
      </div>
    </Modal>
  );
}
