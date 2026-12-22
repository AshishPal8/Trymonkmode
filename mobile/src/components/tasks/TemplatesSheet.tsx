import React, { useEffect, useState } from "react";
import { Text, TextInput, TouchableOpacity, View } from "react-native";
import { Crown, Plus, Trash2 } from "lucide-react-native";
import type { TaskTemplate, TemplateItem } from "../../lib/types";
import { apiErrorMessage, isUpgradeError, templatesApi } from "../../lib/api";
import { todayStr } from "../../lib/date";
import { FONT, alpha, isProTier, useColors } from "../../lib/theme";
import { useUserStore } from "../../stores/userStore";
import { useTaskStore } from "../../stores/taskStore";
import { Badge, Button, Field, FieldLabel, Sheet, SectionLabel } from "../ui/kit";
import { DateField } from "../ui/pickers";
import { toast } from "../ui/Toast";

type Starter = Omit<TaskTemplate, "id" | "timesUsed">;

const UPGRADE_MSG = "Templates and routines are part of Monk Pro. Upgrade on the web.";

/** "09:00 Gym" sets a time, "+1 Review" puts it a day later. Same rules as the web. */
function parseLines(text: string): Partial<TemplateItem>[] {
  return text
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
}

/** Tasks → Templates (Monk Pro): add a whole routine to a day in one tap. */
export function TemplatesSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const c = useColors();
  const isPro = useUserStore((s) => isProTier(s.user.planTier));
  const tasks = useTaskStore((s) => s.tasks);
  const loadTasks = useTaskStore((s) => s.load);
  const [mine, setMine] = useState<TaskTemplate[]>([]);
  const [starters, setStarters] = useState<Starter[]>([]);
  const [date, setDate] = useState(todayStr());
  const [busy, setBusy] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("📋");
  const [lines, setLines] = useState("");

  useEffect(() => {
    if (!visible) return;
    templatesApi
      .list()
      .then((res) => {
        setMine(res.data.data.mine ?? []);
        setStarters(res.data.data.starters ?? []);
      })
      .catch(() => {});
  }, [visible]);

  // Next time it opens, start again from today.
  const close = () => {
    if (busy !== null) return;
    setDate(todayStr());
    onClose();
  };

  const gate = () => {
    if (isPro) return true;
    toast.error(UPGRADE_MSG);
    return false;
  };

  const showError = (err: unknown, fallback: string) =>
    toast.error(isUpgradeError(err) ? UPGRADE_MSG : apiErrorMessage(err, fallback));

  const apply = async (tpl: TaskTemplate) => {
    const res = await templatesApi.apply(tpl.id, date);
    await loadTasks();
    toast.success(`${tpl.emoji} ${res.data.message}`);
    onClose();
  };

  const applyMine = async (tpl: TaskTemplate) => {
    if (!gate()) return;
    setBusy(`apply-${tpl.id}`);
    try {
      await apply(tpl);
    } catch (err) {
      showError(err, "Couldn't add the tasks.");
    } finally {
      setBusy(null);
    }
  };

  const save = async (input: { name: string; emoji: string; items: Partial<TemplateItem>[] }) => {
    const res = await templatesApi.create(input as never);
    const created: TaskTemplate = res.data.data;
    setMine((m) => [created, ...m]);
    return created;
  };

  const applyStarter = async (s: Starter) => {
    if (!gate()) return;
    setBusy(`starter-${s.name}`);
    try {
      await apply(await save(s));
    } catch (err) {
      showError(err, "Couldn't use this template.");
    } finally {
      setBusy(null);
    }
  };

  const fromToday = () => {
    if (!gate()) return;
    const today = todayStr();
    const list = tasks.filter((t) => t.dueDate === today);
    if (!list.length) return toast.show("No tasks due today to copy.");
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
      showError(err, "Couldn't save the template.");
    } finally {
      setBusy(null);
    }
  };

  const remove = async (tpl: TaskTemplate) => {
    try {
      await templatesApi.remove(tpl.id);
      setMine((m) => m.filter((x) => x.id !== tpl.id));
    } catch (err) {
      showError(err, "Couldn't delete.");
    }
  };

  const card = (t: Starter, key: string, onUse: () => void, onDelete?: () => void) => (
    <View
      key={key}
      style={{ padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border, backgroundColor: c.card, gap: 6 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={{ fontSize: 20 }}>{t.emoji}</Text>
        <Text numberOfLines={1} style={{ flex: 1, color: c.text, fontSize: 15, fontWeight: "700" }}>
          {t.name}
        </Text>
        {onDelete ? (
          <TouchableOpacity onPress={onDelete} hitSlop={8} accessibilityRole="button" accessibilityLabel={`Delete ${t.name}`}>
            <Trash2 size={16} color={c.subtle} />
          </TouchableOpacity>
        ) : null}
        <Button
          title="Use"
          size="sm"
          onPress={onUse}
          loading={busy === key}
          disabled={busy !== null && busy !== key}
          icon={!isPro ? <Crown size={13} color="#fff" /> : undefined}
        />
      </View>
      <Text numberOfLines={2} style={{ color: c.subtle, fontSize: 12 }}>
        {t.items.map((i) => `${i.dueTime ? `${i.dueTime} ` : ""}${i.title}`).join(" · ")}
      </Text>
    </View>
  );

  return (
    <Sheet visible={visible} onClose={close} title="Templates & routines" subtitle="Add a whole routine to your day in one tap.">
      <View style={{ gap: 16 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
          <DateField label="Add to" value={date} onChange={setDate} />
          {!isPro ? <Badge label="PRO" icon={<Crown size={11} color={c.primary} />} /> : null}
        </View>

        {mine.length > 0 ? (
          <View style={{ gap: 8 }}>
            <SectionLabel>Your templates</SectionLabel>
            {mine.map((t) => card(t, `apply-${t.id}`, () => applyMine(t), () => remove(t)))}
          </View>
        ) : null}

        {starters.length > 0 ? (
          <View style={{ gap: 8 }}>
            <SectionLabel>Ready-made</SectionLabel>
            {starters.map((t) => card(t, `starter-${t.name}`, () => applyStarter(t)))}
          </View>
        ) : null}

        {editing ? (
          <View style={{ gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: c.border }}>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Field value={emoji} onChangeText={setEmoji} maxLength={4} accessibilityLabel="Emoji" style={{ width: 56, textAlign: "center" }} />
              <View style={{ flex: 1 }}>
                <Field value={name} onChangeText={setName} placeholder="Template name, e.g. Gym day" maxLength={80} />
              </View>
            </View>
            <View>
              <FieldLabel>Tasks (one per line)</FieldLabel>
              <TextInput
                multiline
                value={lines}
                onChangeText={setLines}
                placeholder={"07:00 Gym\n09:00 Deep work\n+1 Review notes   (next day)"}
                placeholderTextColor={alpha(c.subtle, 0.7)}
                accessibilityLabel="Tasks, one per line"
                style={{
                  minHeight: 110,
                  textAlignVertical: "top",
                  color: c.text,
                  fontFamily: FONT.mono,
                  fontSize: 13,
                  padding: 12,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: c.border,
                  backgroundColor: c.isDark ? "#0b0b0e" : "#fff",
                }}
              />
            </View>
            <View style={{ flexDirection: "row", justifyContent: "flex-end", gap: 8 }}>
              <Button title="Cancel" variant="ghost" size="sm" onPress={() => setEditing(false)} />
              <Button title="Save template" size="sm" onPress={create} loading={busy === "create"} disabled={busy !== null} />
            </View>
          </View>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            <Button
              title="New template"
              variant="outline"
              size="sm"
              icon={<Plus size={14} color={c.text} />}
              onPress={() => gate() && setEditing(true)}
            />
            <Button title="Save today's tasks as a template" variant="outline" size="sm" onPress={fromToday} />
          </View>
        )}
      </View>
    </Sheet>
  );
}
