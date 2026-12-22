import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Calendar as CalendarIcon,
  CheckSquare,
  DollarSign,
  FileText,
  Sparkles,
  Target,
  X,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import type { PriorityLevel } from "../../lib/types";
import { addDays, todayStr } from "../../lib/date";
import { PRIORITY_COLOR, alpha, useColors } from "../../lib/theme";
import { useUIStore, type QuickTab } from "../../stores/uiStore";
import { useTaskStore } from "../../stores/taskStore";
import { useHabitStore } from "../../stores/habitStore";
import {
  useCalendarStore,
  useFinanceStore,
  useGoalsStore,
  useNotesStore,
} from "../../stores/moduleStores";
import { Button, Chip, Field, FieldLabel } from "../ui/kit";
import { DateField, TimeField } from "../ui/pickers";
import { toast } from "../ui/Toast";

const TABS: { id: QuickTab; label: string; icon: LucideIcon }[] = [
  { id: "task", label: "Task", icon: CheckSquare },
  { id: "note", label: "Note", icon: FileText },
  { id: "habit", label: "Habit", icon: Zap },
  { id: "event", label: "Event", icon: CalendarIcon },
  { id: "expense", label: "Finance", icon: DollarSign },
  { id: "goal", label: "Goal", icon: Target },
];
/** Header and button text for each tab, so the sheet says what is being created. */
const TAB_COPY: Record<QuickTab, { title: string; description: string; cta: string }> = {
  task: { title: "New Task", description: "Add something to get done, with a priority and due date.", cta: "Create Task" },
  note: { title: "New Note", description: "Capture an idea or thought before it slips away.", cta: "Save Note" },
  habit: { title: "New Habit", description: "Build a routine you repeat every day.", cta: "Create Habit" },
  event: { title: "New Event", description: "Put something on your calendar.", cta: "Create Event" },
  expense: { title: "New Money Entry", description: "Log an expense or income.", cta: "Save Entry" },
  goal: { title: "New Goal", description: "Set a target with a deadline and milestones.", cta: "Create Goal" },
};
const PRIORITIES: { id: PriorityLevel; label: string }[] = [
  { id: "P1", label: "P1 · Urgent" },
  { id: "P2", label: "P2 · High" },
  { id: "P3", label: "P3 · Normal" },
  { id: "P4", label: "P4 · Low" },
];
const HABIT_CATS = ["Health", "Fitness", "Mindset", "Learning", "Work"];
const EVENT_CATS = ["Deep Work", "Meeting", "Personal", "Health", "Learning"];
const MONEY_CATS = [
  "Food",
  "Transport",
  "Shopping",
  "Bills",
  "Subscriptions",
  "Health",
  "Salary",
  "Other",
];
const GOAL_CATS = ["Learning", "Career", "Health", "Finance", "Personal"];

const Row = ({ children }: { children: React.ReactNode }) => (
  <View style={{ flexDirection: "row", gap: 10 }}>{children}</View>
);
const Wrap = ({ children }: { children: React.ReactNode }) => (
  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
    {children}
  </View>
);

/** Quick Create (web: "Create tasks, notes, habits, events…"). Opens from the + in the dock. */
export function QuickCreate() {
  const tab = useUIStore((s) => s.quickCreate);
  const close = useUIStore((s) => s.closeQuickCreate);
  return (
    <Modal
      visible={!!tab}
      transparent
      animationType="fade"
      onRequestClose={close}
      statusBarTranslucent
    >
      {tab ? (
        <QuickCreateBody key={tab} initialTab={tab} onClose={close} />
      ) : null}
    </Modal>
  );
}

function QuickCreateBody({
  initialTab,
  onClose,
}: {
  initialTab: QuickTab;
  onClose: () => void;
}) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const [tab, setTab] = useState<QuickTab>(initialTab);
  const copy = TAB_COPY[tab];
  const TabIcon = TABS.find((t) => t.id === tab)?.icon ?? Sparkles;
  const [saving, setSaving] = useState(false);
  const today = todayStr();

  // One small form state per tab.
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [priority, setPriority] = useState<PriorityLevel>("P2");
  const [date, setDate] = useState(today);
  const [time, setTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [tags, setTags] = useState("");
  const [category, setCategory] = useState("");
  const [amount, setAmount] = useState("");
  const [income, setIncome] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [deadline, setDeadline] = useState(addDays(today, 30));

  const switchTab = (t: QuickTab) => {
    setTab(t);
    setCategory("");
  };

  const create = async () => {
    const t = title.trim();
    if (!t) return toast.error("Give it a title first.");
    setSaving(true);
    let ok = false;
    if (tab === "task") {
      ok = await useTaskStore.getState().add({
        title: t,
        priority,
        dueDate: date,
        dueTime: time || undefined,
        tags: tags
          .split(/[\s,]+/)
          .filter(Boolean)
          .map((x) => (x.startsWith("#") ? x : `#${x}`)),
      });
    } else if (tab === "note") {
      ok = !!(await useNotesStore.getState().add({
        title: t,
        content: body.trim() || t,
        isPinned: pinned,
        color: "#0052FF",
        tags: [],
      }));
    } else if (tab === "habit") {
      ok = await useHabitStore.getState().add({
        title: t,
        category: category || "Health",
        targetDays: [0, 1, 2, 3, 4, 5, 6],
        timeFrom: time || undefined,
      });
    } else if (tab === "event") {
      const start = time || "09:00";
      const end =
        endTime ||
        `${String(Math.min(23, Number(start.slice(0, 2)) + 1)).padStart(2, "0")}:${start.slice(3)}`;
      if (end <= start) {
        setSaving(false);
        return toast.error("End time should be after the start.");
      }
      ok = !!(await useCalendarStore.getState().add({
        title: t,
        date,
        startTime: start,
        endTime: end,
        category: category || "Deep Work",
        ...(body.trim() ? { description: body.trim() } : {}),
      }));
    } else if (tab === "expense") {
      const amt = Number(amount.replace(/[^\d.]/g, ""));
      if (!(amt > 0)) {
        setSaving(false);
        return toast.error("Enter an amount.");
      }
      ok = !!(await useFinanceStore.getState().add({
        title: t,
        amount: amt,
        type: income ? "income" : "expense",
        category: category || (income ? "Salary" : "Food"),
        date,
        paymentMethod: "UPI",
        time: new Date().toLocaleTimeString("en-US", {
          hour: "numeric",
          minute: "2-digit",
        }),
      }));
    } else if (tab === "goal") {
      const milestones = body
        .split("\n")
        .map((m) => m.trim())
        .filter(Boolean)
        .slice(0, 50)
        .map((m) => ({ title: m }));
      ok = !!(await useGoalsStore.getState().add({
        title: t,
        category: category || "Learning",
        deadline,
        kind: "project",
        ...(milestones.length ? { milestones } : {}),
      }));
    }
    setSaving(false);
    if (ok) {
      toast.success("Created ✓");
      onClose();
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{
        flex: 1,
        justifyContent: "center",
        paddingHorizontal: 14,
        paddingTop: insets.top,
        paddingBottom: insets.bottom,
      }}
    >
      <Pressable
        style={{
          position: "absolute",
          top: 0,
          bottom: 0,
          left: 0,
          right: 0,
          backgroundColor: c.overlay,
        }}
        onPress={onClose}
        accessibilityLabel="Close"
      />
      <View
        style={{
          borderRadius: 26,
          borderWidth: 1,
          borderColor: c.border,
          backgroundColor: c.isDark ? "#0d0d11" : "#fff",
          maxHeight: "88%",
          overflow: "hidden",
        }}
      >
        <View
          style={{
            height: 4,
            backgroundColor: c.primary,
            marginHorizontal: 32,
            borderBottomLeftRadius: 4,
            borderBottomRightRadius: 4,
          }}
        />
        <View
          style={{
            flexDirection: "row",
            alignItems: "flex-start",
            gap: 12,
            padding: 18,
            paddingBottom: 12,
            borderBottomWidth: 1,
            borderBottomColor: c.border,
          }}
        >
          <View
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              backgroundColor: c.primarySoft,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <TabIcon size={18} color={c.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: c.text, fontSize: 17, fontWeight: "800" }}>
              {copy.title}
            </Text>
            <Text style={{ color: c.subtle, fontSize: 12.5, marginTop: 2 }}>
              {copy.description}
            </Text>
          </View>
          <TouchableOpacity
            onPress={onClose}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Close"
            style={{
              padding: 7,
              borderRadius: 12,
              borderWidth: 1,
              borderColor: c.border,
            }}
          >
            <X size={16} color={c.subtle} />
          </TouchableOpacity>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ flexGrow: 0, flexShrink: 0 }}
          contentContainerStyle={{
            gap: 6,
            paddingHorizontal: 18,
            paddingVertical: 12,
          }}
        >
          {TABS.map((t) => {
            const on = tab === t.id;
            const Icon = t.icon;
            return (
              <TouchableOpacity
                key={t.id}
                onPress={() => switchTab(t.id)}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                activeOpacity={0.75}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 12,
                  height: 34,
                  borderRadius: 12,
                  backgroundColor: on ? c.primary : "transparent",
                }}
              >
                <Icon size={15} color={on ? "#fff" : c.subtle} />
                <Text
                  style={{
                    color: on ? "#fff" : c.subtle,
                    fontSize: 13,
                    fontWeight: on ? "800" : "600",
                  }}
                >
                  {t.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{
            gap: 14,
            paddingHorizontal: 18,
            paddingBottom: 8,
          }}
        >
          {tab === "task" ? (
            <>
              <Field
                label="Task title"
                placeholder="e.g. Complete Quarterly Review"
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
              <View>
                <FieldLabel>Priority</FieldLabel>
                <Wrap>
                  {PRIORITIES.map((p) => (
                    <Chip
                      key={p.id}
                      label={p.label}
                      active={priority === p.id}
                      color={PRIORITY_COLOR[p.id]}
                      onPress={() => setPriority(p.id)}
                    />
                  ))}
                </Wrap>
              </View>
              <Row>
                <DateField label="Due date" value={date} onChange={setDate} />
                <TimeField label="Due time" value={time} onChange={setTime} />
              </Row>
              <Field
                label="Tags"
                placeholder="#Work #Sprint"
                value={tags}
                onChangeText={setTags}
                autoCapitalize="none"
              />
            </>
          ) : null}

          {tab === "note" ? (
            <>
              <Field
                label="Note title"
                placeholder="e.g. Architecture Principles"
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
              <Field
                label="Content"
                placeholder="Write your note, checklist, or instructions..."
                value={body}
                onChangeText={setBody}
                multiline
                style={{ minHeight: 110, textAlignVertical: "top" }}
              />
              <View
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  justifyContent: "space-between",
                }}
              >
                <Text style={{ color: c.text, fontWeight: "600" }}>
                  Pin to top
                </Text>
                <Switch
                  value={pinned}
                  onValueChange={setPinned}
                  trackColor={{ true: c.primary }}
                  accessibilityLabel="Pin to top"
                />
              </View>
            </>
          ) : null}

          {tab === "habit" ? (
            <>
              <Field
                label="Habit name"
                placeholder="e.g. Read 20 Pages of Non-Fiction"
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
              <View>
                <FieldLabel>Category</FieldLabel>
                <Wrap>
                  {HABIT_CATS.map((k) => (
                    <Chip
                      key={k}
                      label={k}
                      active={(category || "Health") === k}
                      onPress={() => setCategory(k)}
                    />
                  ))}
                </Wrap>
              </View>
              <TimeField
                label="Time (optional)"
                value={time}
                onChange={setTime}
                placeholder="Any time"
              />
            </>
          ) : null}

          {tab === "event" ? (
            <>
              <Field
                label="Event title"
                placeholder="e.g. Product Strategy Meeting"
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
              <DateField label="Date" value={date} onChange={setDate} />
              <Row>
                <TimeField
                  label="Start"
                  value={time || "09:00"}
                  onChange={setTime}
                />
                <TimeField
                  label="End"
                  value={
                    endTime ||
                    `${String(Math.min(23, Number((time || "09:00").slice(0, 2)) + 1)).padStart(2, "0")}:${(time || "09:00").slice(3)}`
                  }
                  onChange={setEndTime}
                />
              </Row>
              <View>
                <FieldLabel>Category</FieldLabel>
                <Wrap>
                  {EVENT_CATS.map((k) => (
                    <Chip
                      key={k}
                      label={k}
                      active={(category || "Deep Work") === k}
                      onPress={() => setCategory(k)}
                    />
                  ))}
                </Wrap>
              </View>
            </>
          ) : null}

          {tab === "expense" ? (
            <>
              <View
                style={{
                  flexDirection: "row",
                  gap: 6,
                  padding: 4,
                  borderRadius: 14,
                  borderWidth: 1,
                  borderColor: c.border,
                }}
              >
                {[
                  {
                    on: !income,
                    label: "Expense",
                    color: c.danger,
                    set: () => setIncome(false),
                  },
                  {
                    on: income,
                    label: "Income",
                    color: c.success,
                    set: () => setIncome(true),
                  },
                ].map((o) => (
                  <TouchableOpacity
                    key={o.label}
                    onPress={o.set}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: o.on }}
                    style={{
                      flex: 1,
                      height: 34,
                      borderRadius: 10,
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: o.on
                        ? alpha(o.color, 0.16)
                        : "transparent",
                    }}
                  >
                    <Text
                      style={{
                        color: o.on ? o.color : c.subtle,
                        fontWeight: "800",
                        fontSize: 13,
                      }}
                    >
                      {o.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              <Field
                label="Description / Merchant"
                placeholder={income ? "e.g. Salary" : "e.g. Swiggy dinner"}
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
              <Row>
                <View style={{ flex: 1 }}>
                  <Field
                    label="Amount (₹)"
                    placeholder="499"
                    value={amount}
                    onChangeText={setAmount}
                    keyboardType="decimal-pad"
                  />
                </View>
                <DateField label="Date" value={date} onChange={setDate} />
              </Row>
              <View>
                <FieldLabel>Category</FieldLabel>
                <Wrap>
                  {MONEY_CATS.map((k) => (
                    <Chip
                      key={k}
                      label={k}
                      active={(category || (income ? "Salary" : "Food")) === k}
                      onPress={() => setCategory(k)}
                    />
                  ))}
                </Wrap>
              </View>
            </>
          ) : null}

          {tab === "goal" ? (
            <>
              <Field
                label="Goal"
                placeholder="e.g. Master System Design"
                value={title}
                onChangeText={setTitle}
                autoFocus
              />
              <Row>
                <DateField
                  label="Deadline"
                  value={deadline}
                  onChange={setDeadline}
                />
              </Row>
              <View>
                <FieldLabel>Category</FieldLabel>
                <Wrap>
                  {GOAL_CATS.map((k) => (
                    <Chip
                      key={k}
                      label={k}
                      active={(category || "Learning") === k}
                      onPress={() => setCategory(k)}
                    />
                  ))}
                </Wrap>
              </View>
              <Field
                label="Milestones (one per line)"
                placeholder={"Basics\nCaching\nMock interviews"}
                value={body}
                onChangeText={setBody}
                multiline
                style={{ minHeight: 90, textAlignVertical: "top" }}
              />
            </>
          ) : null}
        </ScrollView>

        <View
          style={{
            flexDirection: "row",
            justifyContent: "flex-end",
            gap: 10,
            padding: 18,
            paddingTop: 12,
            borderTopWidth: 1,
            borderTopColor: c.border,
          }}
        >
          <Button title="Cancel" variant="outline" onPress={onClose} />
          <Button
            title={copy.cta}
            icon={<Sparkles size={15} color="#fff" />}
            onPress={create}
            loading={saving}
          />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
