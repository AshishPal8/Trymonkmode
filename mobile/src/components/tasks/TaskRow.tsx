import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import {
  CheckCircle2,
  Clock,
  Lock,
  Pencil,
  Repeat,
  Trash2,
} from "lucide-react-native";
import type { TaskItem } from "../../lib/types";
import { prettyDay, todayStr } from "../../lib/date";
import { FONT, PRIORITY_COLOR, TINT, alpha, useColors } from "../../lib/theme";
import { useTaskStore } from "../../stores/taskStore";
import { CheckCircle } from "../ui/kit";
import { confirm, confirmDelete, showActions } from "../ui/Dialog";

/** Clean task row: tap = edit, circle = done, long-press = more. */
export function TaskRow({
  task,
  onOpen,
  showDate,
}: {
  task: TaskItem;
  onOpen: (t: TaskItem) => void;
  showDate?: boolean;
}) {
  const c = useColors();
  const { toggle, remove, tasks } = useTaskStore();
  const waitingOn = task.blockedBy
    .map((id) => tasks.find((t) => t.id === id))
    .filter((t): t is TaskItem => !!t && !t.completed);
  const overdue = !task.completed && task.dueDate < todayStr();
  const steps = task.subtasks.length;
  const stepsDone = task.subtasks.filter((s) => s.completed).length;

  const onCheck = async () => {
    if (!task.completed && waitingOn.length) {
      const ok = await confirm({
        title: "Still waiting",
        message: `This task is waiting on "${waitingOn[0].title}". Finish it anyway?`,
        confirmLabel: "Finish anyway",
      });
      if (!ok) return;
    }
    toggle(task.id);
  };
  const more = () =>
    showActions(task.title, [
      { label: "Edit", icon: Pencil, onPress: () => onOpen(task) },
      {
        label: task.completed ? "Mark not done" : "Mark done",
        icon: CheckCircle2,
        onPress: onCheck,
      },
      {
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onPress: () => confirmDelete("task", task.title, () => remove(task.id)),
      },
    ]);

  // Only show the details that matter; most tasks are a single clean line.
  const meta: React.ReactNode[] = [];
  if (overdue)
    meta.push(
      <Text
        key="o"
        style={{ color: c.danger, fontSize: 12, fontWeight: "700" }}
      >
        {prettyDay(task.dueDate)}
      </Text>,
    );
  else if (showDate)
    meta.push(
      <Text key="d" style={{ color: c.subtle, fontSize: 12 }}>
        {prettyDay(task.dueDate)}
      </Text>,
    );
  if (task.dueTime)
    meta.push(
      <View
        key="t"
        style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
      >
        <Clock size={11} color={c.subtle} />
        <Text style={{ color: c.subtle, fontSize: 12, fontFamily: FONT.mono }}>
          {task.dueTime}
        </Text>
      </View>,
    );
  if (task.recurrence) meta.push(<Repeat key="r" size={12} color={c.subtle} />);
  if (steps)
    meta.push(
      <Text
        key="s"
        style={{ color: c.subtle, fontSize: 12, fontFamily: FONT.mono }}
      >
        {stepsDone}/{steps}
      </Text>,
    );
  if (waitingOn.length && !task.completed)
    meta.push(<Lock key="l" size={12} color={TINT.amber} />);
  if (task.id < 0)
    meta.push(
      <Text key="p" style={{ color: c.subtle, fontSize: 11 }}>
        · not synced
      </Text>,
    );

  return (
    <TouchableOpacity
      activeOpacity={0.7}
      onPress={() => onOpen(task)}
      onLongPress={more}
      delayLongPress={350}
      accessibilityRole="button"
      accessibilityLabel={`${task.title}. Tap to edit, long press for more`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 18,
        backgroundColor: c.isDark ? "#0e0e12" : "#fff",
        borderWidth: 1,
        borderColor: c.border,
        opacity: task.completed ? 0.55 : 1,
      }}
    >
      <CheckCircle
        checked={task.completed}
        onPress={onCheck}
        label={`Mark ${task.title} ${task.completed ? "not done" : "done"}`}
        color={c.success}
      />
      <View style={{ flex: 1, gap: 4 }}>
        <Text
          numberOfLines={2}
          style={{
            color: c.text,
            fontSize: 15.5,
            fontWeight: "600",
            textDecorationLine: task.completed ? "line-through" : "none",
          }}
        >
          {task.title}
        </Text>
        {meta.length ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            {meta}
          </View>
        ) : null}
      </View>
      <View
        style={{
          width: 8,
          height: 8,
          borderRadius: 4,
          backgroundColor: PRIORITY_COLOR[task.priority],
          borderWidth: 2,
          borderColor: alpha(PRIORITY_COLOR[task.priority], 0.3),
        }}
        accessibilityLabel={`Priority ${task.priority}`}
      />
    </TouchableOpacity>
  );
}
