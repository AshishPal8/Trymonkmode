import React, { useCallback, useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { useRouter } from "expo-router";
import {
  ChevronRight,
  Flame,
  Play,
  Sparkles,
  Timer,
} from "lucide-react-native";
import type { TaskItem } from "../../lib/types";
import { todayStr } from "../../lib/date";
import { FONT, PRIORITY_COLOR, TINT, alpha, useColors } from "../../lib/theme";
import { useUserStore } from "../../stores/userStore";
import { useTaskStore } from "../../stores/taskStore";
import { useHabitStore } from "../../stores/habitStore";
import { todayFocusMinutes, useFocusStore } from "../../stores/focusStore";
import { useCalendarStore } from "../../stores/moduleStores";
import { useDashboardStore } from "../../stores/dashboardStore";
import {
  Card,
  CheckCircle,
  ProgressBar,
  Screen,
  SectionLabel,
} from "../../components/ui/kit";
import { TaskSheet } from "../../components/tasks/TaskSheet";

const PRIO = { P1: 0, P2: 1, P3: 2, P4: 3 } as const;
const greet = () => {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

function Stat({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: string;
}) {
  const c = useColors();
  return (
    <View style={{ flex: 1, gap: 3 }}>
      <Text
        style={{
          color: color ?? c.text,
          fontSize: 19,
          fontFamily: FONT.monoBold,
        }}
      >
        {value}
      </Text>
      <Text style={{ color: c.subtle, fontSize: 11.5, fontWeight: "600" }}>
        {label}
      </Text>
    </View>
  );
}

export default function DashboardScreen() {
  const c = useColors();
  const router = useRouter();
  const user = useUserStore((s) => s.user);
  const refreshProfile = useUserStore((s) => s.refreshProfile);
  const { tasks, load: loadTasks, toggle } = useTaskStore();
  const { habits, load: loadHabits, checkIn } = useHabitStore();
  const { sessions, loadSessions, status } = useFocusStore();
  const { items: events, load: loadEvents } = useCalendarStore();
  const dash = useDashboardStore();
  const [edit, setEdit] = useState<TaskItem | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const loadAll = useCallback(async () => {
    await Promise.allSettled([
      loadTasks(),
      loadHabits(),
      loadSessions(),
      loadEvents(),
      refreshProfile(),
      useDashboardStore.getState().load(),
    ]);
  }, [loadTasks, loadHabits, loadSessions, loadEvents, refreshProfile]);
  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const today = todayStr();
  const todayTasks = tasks.filter(
    (t) => t.dueDate === today || (!t.completed && t.dueDate < today),
  );
  const pending = todayTasks
    .filter((t) => !t.completed)
    .sort(
      (a, b) =>
        PRIO[a.priority] - PRIO[b.priority] ||
        (a.dueTime || "99").localeCompare(b.dueTime || "99"),
    );
  const done = todayTasks.length - pending.length;
  const dow = new Date().getDay();
  const habitsDue = habits.filter((h) => h.targetDays.includes(dow));
  const habitsDone = habitsDue.filter((h) =>
    h.completedDates.includes(today),
  ).length;
  const focusMin = todayFocusMinutes(sessions);
  const todaysEvents = events
    .filter((e) => e.date === today)
    .sort((a, b) => a.startTime.localeCompare(b.startTime));
  const levelStart = user.levelStartXp ?? 0;
  const levelNext = user.nextLevelXp ?? 1000;
  const firstName = (user.name || "").split(" ")[0];

  const onRefresh = async () => {
    setRefreshing(true);
    await loadAll();
    setRefreshing(false);
  };

  return (
    <Screen title="Dashboard" onRefresh={onRefresh} refreshing={refreshing}>
      {/* Greeting */}
      <View style={{ gap: 2 }}>
        <Text style={{ color: c.subtle, fontSize: 13, fontWeight: "600" }}>
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "short",
            day: "numeric",
          })}
        </Text>
        <Text
          style={{
            color: c.text,
            fontSize: 24,
            fontWeight: "800",
            letterSpacing: -0.5,
          }}
        >
          {greet()}
          {firstName ? `, ${firstName}` : ""} 👋
        </Text>
        <Text style={{ color: c.subtle, fontSize: 14 }}>
          {pending.length ? (
            <>
              <Text style={{ color: c.primary, fontWeight: "800" }}>
                {pending.length}
              </Text>{" "}
              {pending.length === 1 ? "task" : "tasks"} left today
            </>
          ) : todayTasks.length ? (
            "All done for today 🎉"
          ) : (
            "Nothing due today"
          )}
        </Text>
      </View>

      {/* One card of today's numbers */}
      <Card padding={16}>
        <View style={{ flexDirection: "row" }}>
          <Stat
            label="Focus"
            value={`${Math.floor(focusMin / 60)}h ${focusMin % 60}m`}
          />
          <Stat label="Tasks" value={`${done}/${todayTasks.length}`} />
          <Stat label="Habits" value={`${habitsDone}/${habitsDue.length}`} />
          <Stat label="Streak" value={`${user.streak}🔥`} color={TINT.orange} />
        </View>
        <View style={{ gap: 6 }}>
          <View
            style={{ flexDirection: "row", justifyContent: "space-between" }}
          >
            <Text style={{ color: c.text, fontSize: 12.5, fontWeight: "700" }}>
              Level {user.level}
            </Text>
            <Text
              style={{ color: c.subtle, fontSize: 12, fontFamily: FONT.mono }}
            >
              {Math.max(0, levelNext - user.xp).toLocaleString("en-IN")} XP to
              go
            </Text>
          </View>
          <ProgressBar
            pct={
              ((user.xp - levelStart) / Math.max(1, levelNext - levelStart)) *
              100
            }
            height={6}
          />
        </View>
      </Card>

      {/* Focus */}
      <TouchableOpacity
        onPress={() => router.push("/(tabs)/focus")}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Open focus timer"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          paddingVertical: 14,
          paddingHorizontal: 16,
          borderRadius: 20,
          backgroundColor: c.primary,
        }}
      >
        {status === "running" ? (
          <Timer size={20} color="#fff" />
        ) : (
          <Play size={20} color="#fff" fill="#fff" />
        )}
        <Text
          style={{ color: "#fff", fontWeight: "800", fontSize: 15, flex: 1 }}
        >
          {status === "running"
            ? "Focus running"
            : status === "paused"
              ? "Timer paused"
              : "Start a focus session"}
        </Text>
        <ChevronRight size={18} color="#fff" />
      </TouchableOpacity>

      {/* Up next */}
      <View style={{ gap: 10 }}>
        <SectionLabel
          right={
            <TouchableOpacity
              onPress={() => router.push("/(tabs)/tasks")}
              hitSlop={8}
              accessibilityRole="link"
            >
              <Text
                style={{ color: c.primary, fontWeight: "700", fontSize: 13 }}
              >
                See all
              </Text>
            </TouchableOpacity>
          }
        >
          Up next
        </SectionLabel>
        {pending.length ? (
          <Card padding={6} radius={20}>
            {pending.slice(0, 4).map((t, i) => (
              <TouchableOpacity
                key={t.id}
                onPress={() => setEdit(t)}
                activeOpacity={0.7}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: c.border,
                }}
              >
                <CheckCircle
                  checked={false}
                  onPress={() => toggle(t.id)}
                  label={`Mark ${t.title} done`}
                  size={22}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    color: c.text,
                    fontSize: 15,
                    fontWeight: "600",
                    flex: 1,
                  }}
                >
                  {t.title}
                </Text>
                {t.dueDate < today ? (
                  <Text
                    style={{ color: c.danger, fontSize: 12, fontWeight: "700" }}
                  >
                    Overdue
                  </Text>
                ) : t.dueTime ? (
                  <Text
                    style={{
                      color: c.subtle,
                      fontSize: 12,
                      fontFamily: FONT.mono,
                    }}
                  >
                    {t.dueTime}
                  </Text>
                ) : null}
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 4,
                    backgroundColor: PRIORITY_COLOR[t.priority],
                  }}
                />
              </TouchableOpacity>
            ))}
          </Card>
        ) : (
          <Text style={{ color: c.subtle, fontSize: 14 }}>
            You&apos;re clear. Tap + to plan something.
          </Text>
        )}
      </View>

      {/* AI tip, only when there is one */}
      {dash.tip && !dash.tipLocked && dash.tipDate === today ? (
        <View
          style={{
            flexDirection: "row",
            gap: 10,
            padding: 14,
            borderRadius: 18,
            backgroundColor: alpha(c.primary, 0.08),
          }}
        >
          <Sparkles size={16} color={c.primary} />
          <Text
            style={{ color: c.text, fontSize: 13.5, lineHeight: 20, flex: 1 }}
          >
            {dash.tip}
          </Text>
        </View>
      ) : null}

      {/* Habits */}
      {habitsDue.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel
            right={
              <Text
                style={{ color: c.subtle, fontFamily: FONT.mono, fontSize: 12 }}
              >
                {habitsDone}/{habitsDue.length}
              </Text>
            }
          >
            Habits
          </SectionLabel>
          <Card padding={6} radius={20}>
            {habitsDue.slice(0, 5).map((h, i) => {
              const on = h.completedDates.includes(today);
              return (
                <TouchableOpacity
                  key={h.id}
                  onPress={() => checkIn(h.id, today)}
                  activeOpacity={0.7}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 12,
                    paddingHorizontal: 10,
                    borderTopWidth: i ? 1 : 0,
                    borderTopColor: c.border,
                  }}
                >
                  <CheckCircle
                    checked={on}
                    onPress={() => checkIn(h.id, today)}
                    label={`Check in ${h.title}`}
                    size={22}
                  />
                  <Text
                    style={{
                      color: on ? c.subtle : c.text,
                      fontSize: 15,
                      fontWeight: "600",
                      flex: 1,
                    }}
                  >
                    {h.title}
                  </Text>
                  {h.streak ? (
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        gap: 3,
                      }}
                    >
                      <Flame size={13} color={TINT.orange} />
                      <Text
                        style={{
                          color: TINT.orange,
                          fontSize: 12,
                          fontFamily: FONT.monoBold,
                        }}
                      >
                        {h.streak}
                      </Text>
                    </View>
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </Card>
        </View>
      ) : null}

      {/* Schedule, only when there's something */}
      {todaysEvents.length ? (
        <View style={{ gap: 10 }}>
          <SectionLabel
            right={
              <TouchableOpacity
                onPress={() => router.push("/(tabs)/calendar")}
                hitSlop={8}
                accessibilityRole="link"
              >
                <Text
                  style={{ color: c.primary, fontWeight: "700", fontSize: 13 }}
                >
                  Calendar
                </Text>
              </TouchableOpacity>
            }
          >
            Today&apos;s schedule
          </SectionLabel>
          <Card padding={6} radius={20}>
            {todaysEvents.slice(0, 4).map((e, i) => (
              <View
                key={e.id}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 12,
                  paddingVertical: 12,
                  paddingHorizontal: 10,
                  borderTopWidth: i ? 1 : 0,
                  borderTopColor: c.border,
                }}
              >
                <Text
                  style={{
                    color: c.subtle,
                    fontSize: 12.5,
                    fontFamily: FONT.mono,
                    width: 46,
                  }}
                >
                  {e.startTime}
                </Text>
                <View
                  style={{
                    width: 3,
                    alignSelf: "stretch",
                    borderRadius: 2,
                    backgroundColor: c.primary,
                  }}
                />
                <Text
                  numberOfLines={1}
                  style={{
                    color: c.text,
                    fontSize: 15,
                    fontWeight: "600",
                    flex: 1,
                  }}
                >
                  {e.title}
                </Text>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <TaskSheet visible={!!edit} task={edit} onClose={() => setEdit(null)} />
    </Screen>
  );
}
