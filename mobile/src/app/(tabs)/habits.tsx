import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Flame, Pencil, Trash2 } from "lucide-react-native";
import type { HabitItem } from "../../lib/types";
import { addDays, todayStr } from "../../lib/date";
import { FONT, TINT, useColors } from "../../lib/theme";
import { useHabitStore } from "../../stores/habitStore";
import { useUIStore } from "../../stores/uiStore";
import {
  Button,
  Card,
  CheckCircle,
  Chip,
  Empty,
  ErrorRow,
  Field,
  FieldLabel,
  ProgressBar,
  Screen,
  SectionLabel,
  Sheet,
} from "../../components/ui/kit";
import { confirmDelete, showActions } from "../../components/ui/Dialog";

const CATS = [
  "Health",
  "Fitness",
  "Mindset",
  "Learning",
  "Work",
  "Productivity",
];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function EditHabit({
  habit,
  onClose,
}: {
  habit: HabitItem;
  onClose: () => void;
}) {
  const { update } = useHabitStore();
  const [title, setTitle] = useState(habit.title);
  const [category, setCategory] = useState(habit.category);
  const [days, setDays] = useState<number[]>(habit.targetDays);
  return (
    <>
      <Field
        label="Habit"
        value={title}
        onChangeText={setTitle}
        maxLength={255}
      />
      <View>
        <FieldLabel>Category</FieldLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {CATS.map((k) => (
            <Chip
              key={k}
              label={k}
              active={category === k}
              onPress={() => setCategory(k)}
            />
          ))}
        </View>
      </View>
      <View>
        <FieldLabel>Which days</FieldLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {DAYS.map((d, i) => (
            <Chip
              key={d}
              label={d}
              active={days.includes(i)}
              onPress={() =>
                setDays(
                  days.includes(i)
                    ? days.filter((x) => x !== i)
                    : [...days, i].sort(),
                )
              }
            />
          ))}
        </View>
      </View>
      <Button
        title="Save"
        disabled={!title.trim() || !days.length}
        onPress={() => {
          update(habit.id, { title: title.trim(), category, targetDays: days });
          onClose();
        }}
      />
    </>
  );
}

function HabitRow({
  h,
  day,
  onEdit,
}: {
  h: HabitItem;
  day: string;
  onEdit: (h: HabitItem) => void;
}) {
  const c = useColors();
  const { checkIn, remove } = useHabitStore();
  const done = h.completedDates.includes(day);
  const more = () =>
    showActions(h.title, [
      { label: "Edit", icon: Pencil, onPress: () => onEdit(h) },
      {
        label: "Delete",
        icon: Trash2,
        destructive: true,
        onPress: () =>
          confirmDelete(
            "habit",
            h.title,
            () => remove(h.id),
            "with its streak",
          ),
      },
    ]);
  return (
    <TouchableOpacity
      onPress={() => checkIn(h.id, day)}
      onLongPress={more}
      delayLongPress={350}
      activeOpacity={0.7}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${h.title}. Tap to check in, long press for more`}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        paddingVertical: 15,
        paddingHorizontal: 16,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: done ? TINT.emerald + "55" : c.border,
        backgroundColor: c.isDark ? "#0e0e12" : "#fff",
      }}
    >
      <CheckCircle
        checked={done}
        onPress={() => checkIn(h.id, day)}
        label={`Check in ${h.title}`}
      />
      <View style={{ flex: 1 }}>
        <Text
          style={{
            color: done ? c.subtle : c.text,
            fontSize: 15.5,
            fontWeight: "600",
          }}
        >
          {h.title}
        </Text>
        <Text style={{ color: c.subtle, fontSize: 12, marginTop: 2 }}>
          {h.category}
        </Text>
      </View>
      <View
        style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
        accessibilityLabel={`${h.streak} day streak`}
      >
        <Flame size={14} color={h.streak ? TINT.orange : c.subtle} />
        <Text
          style={{
            color: h.streak ? TINT.orange : c.subtle,
            fontSize: 13,
            fontFamily: FONT.monoBold,
          }}
        >
          {h.streak}
        </Text>
      </View>
    </TouchableOpacity>
  );
}

export default function HabitsScreen() {
  const c = useColors();
  const { habits, load, loading, error } = useHabitStore();
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);
  const today = todayStr();
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState<HabitItem | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6));
  const dow = new Date(`${day}T12:00:00`).getDay();
  const due = habits.filter((h) => h.targetDays.includes(dow));
  const doneCount = due.filter((h) => h.completedDates.includes(day)).length;
  const others = habits.filter((h) => !h.targetDays.includes(dow));

  return (
    <Screen
      title="Habits"
      onRefresh={load}
      refreshing={loading && habits.length > 0}
    >
      <Card padding={12} radius={22}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          {week.map((d) => {
            const on = d === day;
            const date = new Date(`${d}T12:00:00`);
            return (
              <TouchableOpacity
                key={d}
                onPress={() => setDay(d)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                accessibilityLabel={date.toDateString()}
                style={{
                  alignItems: "center",
                  paddingVertical: 8,
                  width: 42,
                  borderRadius: 14,
                  backgroundColor: on ? c.primary : "transparent",
                }}
              >
                <Text
                  style={{
                    color: on ? "#fff" : c.subtle,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  {DAYS[date.getDay()].slice(0, 1)}
                </Text>
                <Text
                  style={{
                    color: on ? "#fff" : c.text,
                    fontSize: 16,
                    fontFamily: FONT.monoBold,
                    marginTop: 3,
                  }}
                >
                  {date.getDate()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
        {due.length ? (
          <View style={{ gap: 6, paddingHorizontal: 4 }}>
            <View
              style={{ flexDirection: "row", justifyContent: "space-between" }}
            >
              <Text style={{ color: c.text, fontSize: 13, fontWeight: "700" }}>
                {day === today
                  ? "Today"
                  : new Date(`${day}T12:00:00`).toLocaleDateString("en-US", {
                      weekday: "long",
                    })}
              </Text>
              <Text
                style={{
                  color: c.subtle,
                  fontSize: 12.5,
                  fontFamily: FONT.mono,
                }}
              >
                {doneCount}/{due.length} done
              </Text>
            </View>
            <ProgressBar
              pct={(doneCount / due.length) * 100}
              color={TINT.emerald}
              height={6}
            />
          </View>
        ) : null}
      </Card>

      {error ? <ErrorRow text={error} onRetry={load} /> : null}

      {habits.length === 0 && !loading ? (
        <Empty
          emoji="🔥"
          title="No habits yet"
          text="Start with one small thing you want to do every day."
          action={
            <Button
              title="Add a habit"
              size="sm"
              onPress={() => openQuickCreate("habit")}
            />
          }
        />
      ) : (
        <>
          {due.map((h) => (
            <HabitRow key={h.id} h={h} day={day} onEdit={setEditing} />
          ))}
          {others.length ? <SectionLabel>Not today</SectionLabel> : null}
          {others.map((h) => (
            <HabitRow key={h.id} h={h} day={day} onEdit={setEditing} />
          ))}
        </>
      )}

      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title="Edit habit"
      >
        {editing ? (
          <EditHabit
            key={editing.id}
            habit={editing}
            onClose={() => setEditing(null)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
