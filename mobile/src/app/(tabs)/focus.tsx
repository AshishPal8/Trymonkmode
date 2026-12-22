import React, { useEffect, useState } from "react";
import {
  AppState,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import {
  ChevronDown,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
} from "lucide-react-native";
import { todayStr } from "../../lib/date";
import { FONT, alpha, useColors } from "../../lib/theme";
import {
  todayFocusMinutes,
  useFocusStore,
  type FocusMode,
} from "../../stores/focusStore";
import { useTaskStore } from "../../stores/taskStore";
import { Button, Card, Chip, Screen, Sheet } from "../../components/ui/kit";

const LENGTHS = [15, 25, 30, 35, 45, 50, 60, 90];
const TAGS = ["Deep Work", "Study", "Coding", "Reading", "Writing", "Admin"];

const mmss = (ms: number) => {
  const total = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

function Pill({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="button"
      activeOpacity={0.7}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 4,
        paddingHorizontal: 12,
        height: 34,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: c.border,
        backgroundColor: c.muted,
      }}
    >
      <Text style={{ color: c.text, fontSize: 13, fontWeight: "600" }}>
        {label}
      </Text>
      <ChevronDown size={14} color={c.subtle} />
    </TouchableOpacity>
  );
}

export default function FocusScreen() {
  const c = useColors();
  const f = useFocusStore();
  const tasks = useTaskStore((s) => s.tasks);
  const [now, setNow] = useState(() => Date.now());
  const [pick, setPick] = useState<null | "length" | "task" | "tag">(null);

  useEffect(() => {
    useFocusStore.getState().loadSessions();
    const t = setInterval(() => {
      setNow(Date.now());
      useFocusStore.getState().check();
    }, 500);
    const sub = AppState.addEventListener(
      "change",
      (st) => st === "active" && useFocusStore.getState().check(),
    );
    return () => {
      clearInterval(t);
      sub.remove();
    };
  }, []);

  const total =
    (f.mode === "focus"
      ? f.focusMinutes
      : f.mode === "short"
        ? f.shortBreak
        : f.longBreak) * 60_000;
  const left =
    f.status === "running" && f.endsAt ? f.endsAt - now : f.remainingMs;
  const pct = total ? 1 - Math.max(0, left) / total : 0;
  const tint = f.mode === "focus" ? c.primary : c.success;
  const size = 248;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const idle = f.status === "idle";
  const minutesToday = todayFocusMinutes(f.sessions);
  const today = todayStr();
  const openTasks = tasks
    .filter((t) => !t.completed && t.dueDate <= today)
    .slice(0, 20);
  const task = tasks.find((t) => t.id === f.taskId);
  const modes: { id: FocusMode; label: string; min: number }[] = [
    { id: "focus", label: "Focus", min: f.focusMinutes },
    { id: "short", label: "Break", min: f.shortBreak },
    { id: "long", label: "Long Break", min: f.longBreak },
  ];

  return (
    <Screen title="Focus Timer">
      <Card>
        {/* Mode switch */}
        <View
          style={{
            flexDirection: "row",
            gap: 4,
            padding: 4,
            borderRadius: 16,
            backgroundColor: alpha(c.muted, 0.8),
          }}
        >
          {modes.map((m) => {
            const on = f.mode === m.id;
            return (
              <TouchableOpacity
                key={m.id}
                onPress={() => f.setMode(m.id)}
                disabled={!idle && !on}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={{
                  flex: 1,
                  alignItems: "center",
                  paddingVertical: 8,
                  borderRadius: 12,
                  backgroundColor: on
                    ? m.id === "focus"
                      ? c.primary
                      : c.success
                    : "transparent",
                  opacity: !idle && !on ? 0.5 : 1,
                }}
              >
                <Text
                  style={{
                    color: on ? "#fff" : c.subtle,
                    fontWeight: "800",
                    fontSize: 13,
                  }}
                >
                  {m.label}
                </Text>
                <Text
                  style={{
                    color: on ? "rgba(255,255,255,0.85)" : c.subtle,
                    fontSize: 11.5,
                    fontFamily: FONT.mono,
                  }}
                >
                  ({m.min}m)
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {idle && f.mode === "focus" ? (
          <View
            style={{
              flexDirection: "row",
              gap: 8,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            <Pill
              label={`${f.focusMinutes} min`}
              onPress={() => setPick("length")}
            />
            <Pill
              label={
                task
                  ? task.title.length > 18
                    ? `${task.title.slice(0, 17)}…`
                    : task.title
                  : "No task"
              }
              onPress={() => setPick("task")}
            />
            <Pill label={f.tag} onPress={() => setPick("tag")} />
          </View>
        ) : task && !idle ? (
          <Text style={{ color: c.subtle, textAlign: "center", fontSize: 13 }}>
            {task.title}
          </Text>
        ) : null}

        {/* Ring */}
        <View
          style={{
            alignItems: "center",
            justifyContent: "center",
            marginVertical: 6,
          }}
          accessible
          accessibilityLabel={`${mmss(left)} left`}
        >
          <Svg width={size} height={size}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={alpha(c.subtle, 0.14)}
              strokeWidth={stroke}
              fill="none"
            />
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={tint}
              strokeWidth={stroke}
              fill="none"
              strokeLinecap="round"
              strokeDasharray={`${circ}`}
              strokeDashoffset={circ * (1 - pct)}
              transform={`rotate(-90 ${size / 2} ${size / 2})`}
            />
          </Svg>
          <View style={{ position: "absolute", alignItems: "center" }}>
            <Text
              style={{
                color: c.text,
                fontSize: 54,
                fontFamily: FONT.monoBold,
                letterSpacing: -1,
              }}
            >
              {mmss(left)}
            </Text>
            <Text
              style={{
                color: c.subtle,
                fontSize: 12,
                fontWeight: "800",
                letterSpacing: 1.2,
              }}
            >
              {f.status === "paused"
                ? "PAUSED"
                : f.status === "running"
                  ? f.mode === "focus"
                    ? "IN THE ZONE"
                    : "ON A BREAK"
                  : f.mode === "focus"
                    ? "READY TO FOCUS"
                    : "READY FOR A BREAK"}
            </Text>
          </View>
        </View>

        <View
          style={{ flexDirection: "row", gap: 10, justifyContent: "center" }}
        >
          <Button
            title="Reset"
            iconOnly
            variant="outline"
            onPress={f.stop}
            disabled={idle}
            icon={<RotateCcw size={17} color={c.text} />}
            style={{ width: 48 }}
          />
          <Button
            title={
              f.status === "running"
                ? "Pause"
                : f.status === "paused"
                  ? "Resume"
                  : f.mode === "focus"
                    ? "Start Focus"
                    : "Start Break"
            }
            size="lg"
            onPress={f.status === "running" ? f.pause : f.start}
            icon={
              f.status === "running" ? (
                <Pause size={18} color="#fff" />
              ) : (
                <Play size={18} color="#fff" />
              )
            }
            style={{ flex: 1, backgroundColor: tint }}
          />
          <Button
            title="Skip"
            iconOnly
            variant="outline"
            onPress={f.skip}
            icon={<SkipForward size={17} color={c.text} />}
            style={{ width: 48 }}
          />
        </View>
        <Text style={{ color: c.subtle, fontSize: 12, textAlign: "center" }}>
          {minutesToday} min focused today · long break after {f.longBreakEvery}
        </Text>
      </Card>

      <Sheet
        visible={pick !== null}
        onClose={() => setPick(null)}
        title={
          pick === "length"
            ? "Focus length"
            : pick === "tag"
              ? "Tag"
              : "What are you working on?"
        }
      >
        {pick === "length" ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {LENGTHS.map((m) => (
              <Chip
                key={m}
                label={`${m} min`}
                active={f.focusMinutes === m}
                onPress={() => {
                  f.setFocusMinutes(m);
                  setPick(null);
                }}
              />
            ))}
          </View>
        ) : pick === "tag" ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {TAGS.map((t) => (
              <Chip
                key={t}
                label={t}
                active={f.tag === t}
                onPress={() => {
                  f.setTag(t);
                  setPick(null);
                }}
              />
            ))}
          </View>
        ) : (
          <ScrollView
            style={{ maxHeight: 420 }}
            contentContainerStyle={{ gap: 8 }}
          >
            {[
              { id: null as number | null, title: "No specific task" },
              ...openTasks.map((t) => ({
                id: t.id as number | null,
                title: t.title,
              })),
            ].map((t) => (
              <TouchableOpacity
                key={String(t.id)}
                onPress={() => {
                  f.setTask(t.id);
                  setPick(null);
                }}
                style={{
                  padding: 14,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: f.taskId === t.id ? c.primary : c.border,
                  backgroundColor: f.taskId === t.id ? c.primarySoft : c.card,
                }}
              >
                <Text style={{ color: c.text, fontWeight: "600" }}>
                  {t.title}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}
      </Sheet>
    </Screen>
  );
}
