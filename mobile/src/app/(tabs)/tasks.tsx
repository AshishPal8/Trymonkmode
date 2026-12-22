import React, { useEffect, useMemo, useState } from "react";
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { LayoutTemplate, Search, SlidersHorizontal, X } from "lucide-react-native";
import type { PriorityLevel, TaskItem } from "../../lib/types";
import { prettyDay, todayStr } from "../../lib/date";
import { PRIORITY_COLOR, alpha, useColors } from "../../lib/theme";
import { useTaskStore } from "../../stores/taskStore";
import { useUIStore } from "../../stores/uiStore";
import {
  Button,
  Chip,
  Empty,
  ErrorRow,
  Screen,
  SectionLabel,
  Segmented,
} from "../../components/ui/kit";
import { TaskRow } from "../../components/tasks/TaskRow";
import { TaskSheet } from "../../components/tasks/TaskSheet";
import { TemplatesSheet } from "../../components/tasks/TemplatesSheet";

type Tab = "today" | "upcoming" | "all" | "done";
const PRIO = { P1: 0, P2: 1, P3: 2, P4: 3 } as const;
const byTimeThenPriority = (a: TaskItem, b: TaskItem) =>
  (a.dueTime || "99:99").localeCompare(b.dueTime || "99:99") ||
  PRIO[a.priority] - PRIO[b.priority];

export default function TasksScreen() {
  const c = useColors();
  const { tasks, load, loading, error } = useTaskStore();
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);
  const [tab, setTab] = useState<Tab>("today");
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [prio, setPrio] = useState<PriorityLevel | "all">("all");
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState<TaskItem | null>(null);
  const [templatesOpen, setTemplatesOpen] = useState(false);

  useEffect(() => {
    load();
  }, [load]);

  const today = todayStr();
  const pending = tasks.filter((t) => !t.completed);
  const counts = {
    today: pending.filter((t) => t.dueDate <= today).length,
    upcoming: pending.filter((t) => t.dueDate > today).length,
  };
  const filtering = prio !== "all" || !!query.trim();

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = tasks.filter(
      (t) =>
        (prio === "all" || t.priority === prio) &&
        (!q || t.title.toLowerCase().includes(q)),
    );
    if (tab === "today") {
      const overdue = list
        .filter((t) => !t.completed && t.dueDate < today)
        .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
      const todays = list
        .filter((t) => t.dueDate === today)
        .sort(
          (a, b) =>
            Number(a.completed) - Number(b.completed) ||
            byTimeThenPriority(a, b),
        );
      return [
        ...(overdue.length
          ? [
              {
                key: "overdue",
                label: "Overdue",
                items: overdue,
                showDate: false,
              },
            ]
          : []),
        {
          key: "today",
          label: overdue.length ? "Today" : "",
          items: todays,
          showDate: false,
        },
      ];
    }
    if (tab === "upcoming") {
      const byDay = new Map<string, TaskItem[]>();
      for (const t of list
        .filter((t) => !t.completed && t.dueDate > today)
        .sort(
          (a, b) =>
            a.dueDate.localeCompare(b.dueDate) || byTimeThenPriority(a, b),
        ))
        byDay.set(t.dueDate, [...(byDay.get(t.dueDate) ?? []), t]);
      return [...byDay.entries()].slice(0, 30).map(([day, items]) => ({
        key: day,
        label: prettyDay(day),
        items,
        showDate: false,
      }));
    }
    if (tab === "all")
      return [
        {
          key: "all",
          label: "",
          items: list
            .filter((t) => !t.completed)
            .sort(
              (a, b) =>
                a.dueDate.localeCompare(b.dueDate) || byTimeThenPriority(a, b),
            ),
          showDate: true,
        },
      ];
    return [
      {
        key: "done",
        label: "",
        items: list
          .filter((t) => t.completed)
          .sort((a, b) =>
            (b.completedAt || b.dueDate).localeCompare(
              a.completedAt || a.dueDate,
            ),
          )
          .slice(0, 60),
        showDate: true,
      },
    ];
  }, [tasks, tab, today, prio, query]);

  const empty = groups.every((g) => g.items.length === 0);

  return (
    <Screen
      title="Tasks"
      onRefresh={load}
      refreshing={loading && tasks.length > 0}
    >
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <View style={{ flex: 1 }}>
          <Segmented
            scroll
            value={tab}
            onChange={setTab}
            items={[
              { id: "today", label: "Today", count: counts.today },
              { id: "upcoming", label: "Upcoming", count: counts.upcoming },
              { id: "all", label: "All" },
              { id: "done", label: "Done" },
            ]}
          />
        </View>
        <TouchableOpacity
          onPress={() => setFiltersOpen(!filtersOpen)}
          accessibilityRole="button"
          accessibilityLabel={
            filtersOpen ? "Hide filters" : "Search and filter"
          }
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: filtering ? c.primary : c.border,
            backgroundColor: filtering ? c.primarySoft : c.card,
          }}
        >
          <SlidersHorizontal
            size={18}
            color={filtering ? c.primary : c.subtle}
          />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setTemplatesOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Templates and routines"
          style={{
            width: 44,
            height: 44,
            borderRadius: 14,
            alignItems: "center",
            justifyContent: "center",
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.card,
          }}
        >
          <LayoutTemplate size={18} color={c.subtle} />
        </TouchableOpacity>
      </View>

      {filtersOpen ? (
        <View style={{ gap: 10 }}>
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 8,
              height: 44,
              paddingHorizontal: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: c.border,
              backgroundColor: c.card,
            }}
          >
            <Search size={16} color={c.subtle} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder="Search tasks"
              placeholderTextColor={alpha(c.subtle, 0.7)}
              style={{ flex: 1, color: c.text, fontSize: 14 }}
              accessibilityLabel="Search tasks"
              returnKeyType="search"
            />
            {query ? (
              <TouchableOpacity
                onPress={() => setQuery("")}
                accessibilityLabel="Clear search"
                hitSlop={8}
              >
                <X size={16} color={c.subtle} />
              </TouchableOpacity>
            ) : null}
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
            style={{ flexGrow: 0 }}
          >
            <Chip
              label="Any priority"
              active={prio === "all"}
              onPress={() => setPrio("all")}
            />
            {(["P1", "P2", "P3", "P4"] as PriorityLevel[]).map((p) => (
              <Chip
                key={p}
                label={p}
                active={prio === p}
                color={PRIORITY_COLOR[p]}
                onPress={() => setPrio(prio === p ? "all" : p)}
              />
            ))}
          </ScrollView>
        </View>
      ) : null}

      {error ? <ErrorRow text={error} onRetry={load} /> : null}

      {empty && !loading ? (
        <Empty
          emoji={tab === "done" ? "🌱" : "🧘"}
          title={
            filtering
              ? "No matches"
              : tab === "done"
                ? "Nothing finished yet"
                : tab === "upcoming"
                  ? "Nothing planned ahead"
                  : "A clear day"
          }
          text={
            filtering
              ? "Try a different search or priority."
              : tab === "done"
                ? "Tasks you finish show up here."
                : "Tap + below to add a task."
          }
          action={
            !filtering && tab !== "done" ? (
              <Button
                title="Add a task"
                size="sm"
                onPress={() => openQuickCreate("task")}
              />
            ) : undefined
          }
        />
      ) : (
        groups.map((g) =>
          g.items.length ? (
            <View key={g.key} style={{ gap: 10 }}>
              {g.label ? (
                <SectionLabel
                  color={g.key === "overdue" ? c.danger : undefined}
                >{`${g.label} · ${g.items.length}`}</SectionLabel>
              ) : null}
              {g.items.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  onOpen={setOpen}
                  showDate={g.showDate}
                />
              ))}
            </View>
          ) : null,
        )
      )}
      {!empty ? (
        <Text
          style={{
            color: alpha(c.subtle, 0.7),
            fontSize: 12,
            textAlign: "center",
          }}
        >
          Tap to edit · long-press for more
        </Text>
      ) : null}

      <TaskSheet visible={!!open} task={open} onClose={() => setOpen(null)} />
      <TemplatesSheet
        visible={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
      />
    </Screen>
  );
}
