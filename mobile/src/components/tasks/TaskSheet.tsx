import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";
import { Repeat, Trash2, X } from "lucide-react-native";
import type { PriorityLevel, Recurrence, TaskItem } from "../../lib/types";
import { addDays, prettyDay, todayStr } from "../../lib/date";
import { PRIORITY_COLOR, useColors } from "../../lib/theme";
import { useTaskStore } from "../../stores/taskStore";
import { Button, CheckCircle, Chip, Field, Sheet } from "../ui/kit";
import { DateField, TimeField } from "../ui/pickers";
import { confirmDelete } from "../ui/Dialog";

const PRIORITIES: { id: PriorityLevel; label: string }[] = [
  { id: "P1", label: "P1 · Urgent" },
  { id: "P2", label: "P2 · High" },
  { id: "P3", label: "P3 · Normal" },
  { id: "P4", label: "P4 · Low" },
];
const REPEATS: { id: string; label: string; value: Recurrence | null }[] = [
  { id: "none", label: "Once", value: null },
  { id: "daily", label: "Every day", value: { freq: "daily" } },
  { id: "weekdays", label: "Weekdays", value: { freq: "weekdays" } },
  { id: "weekly", label: "Every week", value: { freq: "weekly" } },
  { id: "monthly", label: "Every month", value: { freq: "monthly" } },
];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const Label = ({ children }: { children: React.ReactNode }) => {
  const c = useColors();
  return (
    <Text style={{ color: c.subtle, fontSize: 12, fontWeight: "600" }}>
      {children}
    </Text>
  );
};

/** Add a task (no `task`) or edit one. */
export function TaskSheet({
  visible,
  onClose,
  task,
  defaultDate,
}: {
  visible: boolean;
  onClose: () => void;
  task?: TaskItem | null;
  defaultDate?: string;
}) {
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={task ? "Edit task" : "New task"}
    >
      {visible ? (
        <TaskForm
          key={task?.id ?? "new"}
          task={task}
          defaultDate={defaultDate}
          onClose={onClose}
        />
      ) : null}
    </Sheet>
  );
}

function TaskForm({
  onClose,
  task,
  defaultDate,
}: {
  onClose: () => void;
  task?: TaskItem | null;
  defaultDate?: string;
}) {
  const c = useColors();
  const { add, update, remove, toggleSubtask, tasks } = useTaskStore();
  const live = task ? (tasks.find((t) => t.id === task.id) ?? task) : null;

  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.description ?? "");
  const [date, setDate] = useState(task?.dueDate ?? defaultDate ?? todayStr());
  const [time, setTime] = useState(task?.dueTime ?? "");
  const [priority, setPriority] = useState<PriorityLevel>(
    task?.priority ?? "P2",
  );
  const [repeat, setRepeat] = useState<string>(
    task?.recurrence?.freq ?? "none",
  );
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState("");
  const addStep = () => {
    if (!live || !step.trim()) return;
    update(live.id, {
      subtasks: [
        ...live.subtasks,
        { id: `s${Date.now()}`, title: step.trim(), completed: false },
      ],
    });
    setStep("");
  };

  const today = todayStr();
  const days = Array.from({ length: 14 }, (_, i) => addDays(today, i));
  if (!days.includes(date)) days.unshift(date);
  const timeOk = !time || TIME_RE.test(time);

  const save = async () => {
    if (!title.trim() || !timeOk) return;
    setSaving(true);
    const recurrence = REPEATS.find((r) => r.id === repeat)?.value ?? null;
    if (live) {
      await update(live.id, {
        title: title.trim(),
        description: notes,
        dueDate: date,
        dueTime: time || null,
        priority,
        recurrence,
      });
      setSaving(false);
      onClose();
    } else {
      const ok = await add({
        title,
        description: notes || undefined,
        dueDate: date,
        dueTime: time || undefined,
        priority,
        recurrence,
      });
      setSaving(false);
      if (ok) onClose();
    }
  };

  const askDelete = () => {
    if (!live) return;
    confirmDelete("task", live.title, () => {
      remove(live.id);
      onClose();
    });
  };

  return (
    <>
      <Field
        label="Task"
        placeholder="What needs doing?"
        value={title}
        onChangeText={setTitle}
        autoFocus={!live}
        returnKeyType="done"
        onSubmitEditing={save}
        maxLength={255}
      />

      <View style={{ gap: 6 }}>
        <Label>When · {prettyDay(date)}</Label>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8 }}
        >
          {days.map((d) => (
            <Chip
              key={d}
              label={prettyDay(d)}
              active={d === date}
              onPress={() => setDate(d)}
            />
          ))}
        </ScrollView>
      </View>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <DateField label="Due date" value={date} onChange={setDate} />
        <View style={{ flex: 1, gap: 4 }}>
          <TimeField label="Due time" value={time} onChange={setTime} />
          {time ? (
            <Text
              onPress={() => setTime("")}
              style={{
                color: c.subtle,
                fontSize: 12,
                textDecorationLine: "underline",
              }}
            >
              Remove time
            </Text>
          ) : null}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <Label>Priority</Label>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {PRIORITIES.map((p) => (
            <Chip
              key={p.id}
              label={p.label}
              active={priority === p.id}
              color={PRIORITY_COLOR[p.id]}
              onPress={() => setPriority(p.id)}
            />
          ))}
        </View>
      </View>

      <View style={{ gap: 6 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <Repeat size={13} color={c.subtle} />
          <Label>Repeat</Label>
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {REPEATS.map((r) => (
            <Chip
              key={r.id}
              label={r.label}
              active={repeat === r.id}
              onPress={() => setRepeat(r.id)}
            />
          ))}
        </View>
      </View>

      <Field
        label="Notes"
        placeholder="Anything to remember"
        value={notes}
        onChangeText={setNotes}
        multiline
        style={{ minHeight: 70, textAlignVertical: "top" }}
      />

      {live ? (
        <View style={{ gap: 10 }}>
          <Label>Steps</Label>
          {live.subtasks.map((s) => (
            <View
              key={s.id}
              style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
            >
              <CheckCircle
                checked={s.completed}
                onPress={() => toggleSubtask(live.id, s.id)}
                label={s.title}
                size={22}
              />
              <Text
                style={{
                  color: s.completed ? c.subtle : c.text,
                  textDecorationLine: s.completed ? "line-through" : "none",
                  flex: 1,
                }}
              >
                {s.title}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  update(live.id, {
                    subtasks: live.subtasks.filter((x) => x.id !== s.id),
                  })
                }
                hitSlop={8}
                accessibilityLabel={`Remove step ${s.title}`}
              >
                <X size={15} color={c.subtle} />
              </TouchableOpacity>
            </View>
          ))}
          <View style={{ flexDirection: "row", gap: 8 }}>
            <View style={{ flex: 1 }}>
              <Field
                placeholder="Add a step"
                value={step}
                onChangeText={setStep}
                onSubmitEditing={addStep}
                returnKeyType="done"
              />
            </View>
            <Button
              title="Add"
              variant="soft"
              onPress={addStep}
              disabled={!step.trim()}
            />
          </View>
        </View>
      ) : null}

      <Button
        title={live ? "Save" : "Add task"}
        onPress={save}
        loading={saving}
        disabled={!title.trim() || !timeOk}
      />
      {live ? (
        <Button
          title="Delete task"
          variant="ghost"
          icon={<Trash2 size={16} color={c.danger} />}
          onPress={askDelete}
        />
      ) : null}
    </>
  );
}
