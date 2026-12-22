import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react-native";
import { addDays, prettyDay, todayStr, ymd } from "../../lib/date";
import { FONT, PRIORITY_COLOR, alpha, useColors } from "../../lib/theme";
import {
  useCalendarStore,
  type CalendarEvent,
} from "../../stores/moduleStores";
import { useTaskStore } from "../../stores/taskStore";
import { useUIStore } from "../../stores/uiStore";
import {
  Badge,
  Button,
  Card,
  Field,
  RowCard,
  Screen,
  SectionLabel,
  Segmented,
  Sheet,
} from "../../components/ui/kit";
import { DateField, TimeField } from "../../components/ui/pickers";
import { confirmDelete, showActions } from "../../components/ui/Dialog";

type View_ = "month" | "week" | "day";
const WEEK = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function EditEvent({
  event,
  onClose,
}: {
  event: CalendarEvent;
  onClose: () => void;
}) {
  const { update } = useCalendarStore();
  const [title, setTitle] = useState(event.title);
  const [date, setDate] = useState(event.date);
  const [start, setStart] = useState(event.startTime);
  const [end, setEnd] = useState(event.endTime);
  const ok = title.trim() && end > start;
  return (
    <>
      <Field
        label="Event"
        value={title}
        onChangeText={setTitle}
        maxLength={255}
      />
      <DateField label="Date" value={date} onChange={setDate} />
      <View style={{ flexDirection: "row", gap: 10 }}>
        <TimeField label="Start" value={start} onChange={setStart} />
        <TimeField label="End" value={end} onChange={setEnd} />
      </View>
      <Button
        title={end > start ? "Save" : "End must be after start"}
        disabled={!ok}
        onPress={() => {
          update(event.id, {
            title: title.trim(),
            date,
            startTime: start,
            endTime: end,
          });
          onClose();
        }}
      />
    </>
  );
}

function DayCell({
  d,
  tall,
  selected,
  today,
  has,
  onPick,
}: {
  d: string;
  tall?: boolean;
  selected: string;
  today: string;
  has: boolean;
  onPick: (d: string) => void;
}) {
  const c = useColors();
  const on = d === selected;
  const isToday = d === today;
  return (
    <TouchableOpacity
      onPress={() => onPick(d)}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
      accessibilityLabel={new Date(`${d}T12:00:00`).toDateString()}
      style={{
        flex: 1,
        height: tall ? 56 : 44,
        alignItems: "center",
        justifyContent: "center",
        gap: 3,
      }}
    >
      <View
        style={{
          width: 34,
          height: 34,
          borderRadius: 17,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: on
            ? c.primary
            : isToday
              ? c.primarySoft
              : "transparent",
        }}
      >
        <Text
          style={{
            color: on ? "#fff" : isToday ? c.primary : c.text,
            fontSize: 14,
            fontWeight: on || isToday ? "800" : "600",
          }}
        >
          {Number(d.slice(8))}
        </Text>
      </View>
      <View
        style={{
          width: 5,
          height: 5,
          borderRadius: 3,
          backgroundColor: has
            ? on
              ? c.primary
              : alpha(c.primary, 0.8)
            : "transparent",
        }}
      />
    </TouchableOpacity>
  );
}

export default function CalendarScreen() {
  const c = useColors();
  const { items: events, load, loading, remove } = useCalendarStore();
  const tasks = useTaskStore((s) => s.tasks);
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);
  const [editing, setEditing] = useState<CalendarEvent | null>(null);
  const today = todayStr();
  const [mode, setMode] = useState<View_>("month");
  const [selected, setSelected] = useState(today);
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });

  useEffect(() => {
    load();
    useTaskStore.getState().load();
  }, [load]);

  const has = (d: string) =>
    events.some((e) => e.date === d) ||
    tasks.some((t) => !t.completed && t.dueDate === d);
  const monthCells = () => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const daysIn = new Date(
      cursor.getFullYear(),
      cursor.getMonth() + 1,
      0,
    ).getDate();
    const cells: (string | null)[] = Array.from(
      { length: first.getDay() },
      () => null,
    );
    for (let i = 1; i <= daysIn; i++)
      cells.push(ymd(new Date(cursor.getFullYear(), cursor.getMonth(), i)));
    while (cells.length % 7) cells.push(null);
    return cells;
  };
  const weekStart = addDays(
    selected,
    -new Date(`${selected}T12:00:00`).getDay(),
  );
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const shift = (n: number) => {
    if (mode === "month")
      setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));
    else setSelected(addDays(selected, mode === "week" ? 7 * n : n));
  };
  const header =
    mode === "month"
      ? cursor.toLocaleDateString("en-US", { month: "long", year: "numeric" })
      : mode === "week"
        ? `${prettyDay(weekDays[0])} – ${prettyDay(weekDays[6])}`
        : prettyDay(selected);
  const dayEvents = events
    .filter((e) => e.date === selected)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const dayTasks = tasks.filter((t) => !t.completed && t.dueDate === selected);

  return (
    <Screen
      title="Calendar"
      onRefresh={load}
      refreshing={loading && events.length > 0}
    >
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center" }}>
        <View style={{ flex: 1 }}>
          <Segmented
            value={mode}
            onChange={setMode}
            items={[
              { id: "month", label: "Month" },
              { id: "week", label: "Week" },
              { id: "day", label: "Day" },
            ]}
          />
        </View>
        <Button
          title="Add event"
          iconOnly
          icon={<Plus size={18} color="#fff" />}
          onPress={() => openQuickCreate("event")}
          style={{ width: 44 }}
        />
      </View>

      <Card padding={12} radius={22}>
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <TouchableOpacity
            onPress={() => shift(-1)}
            accessibilityLabel="Previous"
            style={{ padding: 8, borderRadius: 10, backgroundColor: c.muted }}
          >
            <ChevronLeft size={17} color={c.text} />
          </TouchableOpacity>
          <Text style={{ color: c.text, fontSize: 17, fontWeight: "800" }}>
            {header}
          </Text>
          <TouchableOpacity
            onPress={() => shift(1)}
            accessibilityLabel="Next"
            style={{ padding: 8, borderRadius: 10, backgroundColor: c.muted }}
          >
            <ChevronRight size={17} color={c.text} />
          </TouchableOpacity>
        </View>
        {mode !== "day" ? (
          <>
            <View
              style={{
                flexDirection: "row",
                gap: 5,
                borderBottomWidth: 1,
                borderBottomColor: c.border,
                paddingBottom: 8,
              }}
            >
              {WEEK.map((w) => (
                <Text
                  key={w}
                  style={{
                    flex: 1,
                    textAlign: "center",
                    color: c.subtle,
                    fontSize: 12,
                    fontWeight: "800",
                  }}
                >
                  {w}
                </Text>
              ))}
            </View>
            {mode === "month" ? (
              Array.from({ length: monthCells().length / 7 }, (_, r) => (
                <View key={r} style={{ flexDirection: "row", gap: 5 }}>
                  {monthCells()
                    .slice(r * 7, r * 7 + 7)
                    .map((d, i) =>
                      d ? (
                        <DayCell
                          key={d}
                          d={d}
                          selected={selected}
                          today={today}
                          has={has(d)}
                          onPick={setSelected}
                        />
                      ) : (
                        <View key={`x${i}`} style={{ flex: 1 }} />
                      ),
                    )}
                </View>
              ))
            ) : (
              <View style={{ flexDirection: "row", gap: 5 }}>
                {weekDays.map((d) => (
                  <DayCell
                    key={d}
                    d={d}
                    tall
                    selected={selected}
                    today={today}
                    has={has(d)}
                    onPick={setSelected}
                  />
                ))}
              </View>
            )}
          </>
        ) : null}
      </Card>

      <SectionLabel>{prettyDay(selected)}</SectionLabel>
      {dayEvents.length === 0 && dayTasks.length === 0 ? (
        <Text style={{ color: c.subtle, fontSize: 13 }}>
          Nothing planned. Tap + Event to add something.
        </Text>
      ) : null}
      {dayEvents.map((e) => (
        <RowCard
          key={e.id}
          label={`${e.title}. Tap for options`}
          onPress={() =>
            showActions(
              e.title,
              [
                {
                  label: "Edit event",
                  icon: Pencil,
                  onPress: () => setEditing(e),
                },
                {
                  label: "Delete event",
                  icon: Trash2,
                  destructive: true,
                  onPress: () =>
                    confirmDelete("event", e.title, () => remove(e.id)),
                },
              ],
              `${e.startTime} – ${e.endTime}`,
            )
          }
        >
          <View
            style={{
              width: 4,
              alignSelf: "stretch",
              borderRadius: 2,
              backgroundColor: c.primary,
            }}
          />
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: c.text, fontWeight: "700", fontSize: 15 }}>
              {e.title}
            </Text>
            <Text
              style={{ color: c.subtle, fontFamily: FONT.mono, fontSize: 12.5 }}
            >
              {e.startTime} – {e.endTime}
            </Text>
          </View>
          <Badge label={e.category} />
        </RowCard>
      ))}
      {dayTasks.map((t) => (
        <RowCard
          key={`t${t.id}`}
          style={{ backgroundColor: alpha(PRIORITY_COLOR[t.priority], 0.06) }}
        >
          <View
            style={{
              width: 7,
              height: 7,
              borderRadius: 4,
              backgroundColor: PRIORITY_COLOR[t.priority],
            }}
          />
          <Text style={{ color: c.text, fontWeight: "600", flex: 1 }}>
            {t.title}
          </Text>
          {t.dueTime ? (
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 3 }}
            >
              <Clock size={12} color={c.subtle} />
              <Text
                style={{ color: c.subtle, fontSize: 12, fontFamily: FONT.mono }}
              >
                {t.dueTime}
              </Text>
            </View>
          ) : (
            <Badge label="Task" color={c.subtle} />
          )}
        </RowCard>
      ))}
      <Sheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title="Edit event"
      >
        {editing ? (
          <EditEvent
            key={editing.id}
            event={editing}
            onClose={() => setEditing(null)}
          />
        ) : null}
      </Sheet>
    </Screen>
  );
}
