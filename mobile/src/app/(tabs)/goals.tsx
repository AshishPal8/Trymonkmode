import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Trash2 } from "lucide-react-native";
import { todayStr } from "../../lib/date";
import { FONT, TINT, useColors } from "../../lib/theme";
import { mutate, onCreated, tempId } from "../../lib/offline";
import { apiErrorMessage } from "../../lib/api";
import { useGoalsStore, type Goal } from "../../stores/moduleStores";
import { useTaskStore } from "../../stores/taskStore";
import { useUIStore } from "../../stores/uiStore";
import {
  Button,
  Card,
  CheckCircle,
  Empty,
  ErrorRow,
  Field,
  ProgressBar,
  Screen,
  Segmented,
  Sheet,
} from "../../components/ui/kit";
import { toast } from "../../components/ui/Toast";
import { confirmDelete } from "../../components/ui/Dialog";

type Filter = "active" | "paused" | "done" | "all";
const CAT_EMOJI: Record<string, string> = {
  Learning: "🧩",
  Career: "💼",
  Health: "💪",
  Finance: "💰",
  Personal: "🌱",
};
const daysLeft = (deadline: string | null) =>
  deadline
    ? Math.ceil(
        (new Date(`${deadline}T12:00:00`).getTime() -
          new Date(`${todayStr()}T12:00:00`).getTime()) /
          86400000,
      )
    : null;

/** Recompute progress after the milestone list changes. */
function withMilestones(g: Goal, milestones: Goal["milestones"]): Goal {
  return {
    ...g,
    milestones,
    progress: milestones.length
      ? Math.round(
          (milestones.filter((m) => m.completed).length / milestones.length) *
            100,
        )
      : g.progress,
  };
}
function swapMilestone(tmp: number, id: number) {
  const st = useGoalsStore.getState();
  st.setItems(
    st.items.map((g) => ({
      ...g,
      milestones: g.milestones.map((m) => (m.id === tmp ? { ...m, id } : m)),
    })),
  );
}
// A milestone added offline was created on the server.
onCreated("milestone", (tmp, data) => swapMilestone(tmp, Number(data.id)));

function GoalDetail({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const c = useColors();
  const { update, remove, setItems } = useGoalsStore();
  const tasks = useTaskStore((s) => s.tasks).filter(
    (t) => t.goalId === goal.id && !t.completed,
  );

  const toggleMilestone = async (id: number, completed: boolean) => {
    const items = useGoalsStore.getState().items;
    const next = items.map((g) => {
      if (g.id !== goal.id) return g;
      const milestones = g.milestones.map((m) =>
        m.id === id ? { ...m, completed } : m,
      );
      return {
        ...g,
        milestones,
        progress: milestones.length
          ? Math.round(
              (milestones.filter((m) => m.completed).length /
                milestones.length) *
                100,
            )
          : g.progress,
      };
    });
    setItems(next);
    try {
      await mutate("patch", `/goals/milestones/${id}`, { completed });
    } catch (err) {
      setItems(items);
      toast.error(apiErrorMessage(err, "Couldn't update the milestone."));
    }
  };
  const live =
    useGoalsStore((s) => s.items.find((g) => g.id === goal.id)) ?? goal;
  const [newMs, setNewMs] = useState("");

  const addMilestone = async () => {
    const title = newMs.trim();
    if (!title) return;
    setNewMs("");
    const tmp = tempId();
    const items = useGoalsStore.getState().items;
    setItems(
      items.map((g) =>
        g.id === goal.id
          ? withMilestones(g, [
              ...g.milestones,
              {
                id: tmp,
                title,
                dueDate: null,
                completed: false,
                orderIndex: g.milestones.length,
              },
            ])
          : g,
      ),
    );
    try {
      const r = await mutate<any>(
        "post",
        `/goals/${goal.id}/milestones`,
        { title },
        { entity: "milestone", tempId: tmp },
      );
      if (r.data?.id) swapMilestone(tmp, Number(r.data.id));
    } catch (err) {
      setItems(items);
      toast.error(apiErrorMessage(err, "Couldn't add the milestone."));
    }
  };

  return (
    <>
      <View style={{ gap: 6 }}>
        <Text style={{ color: c.text, fontSize: 20, fontWeight: "800" }}>
          {live.title}
        </Text>
        {live.description ? (
          <Text style={{ color: c.subtle }}>{live.description}</Text>
        ) : null}
        <ProgressBar pct={live.progress} color={TINT.emerald} />
        <Text style={{ color: c.subtle, fontSize: 12, fontFamily: FONT.mono }}>
          {live.progress}% done
        </Text>
      </View>
      <Text
        style={{
          color: c.subtle,
          fontSize: 12,
          fontWeight: "800",
          letterSpacing: 1,
        }}
      >
        MILESTONES
      </Text>
      {live.milestones.length ? (
        live.milestones.map((m) => (
          <View
            key={m.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              gap: 12,
              padding: 12,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: c.border,
            }}
          >
            <CheckCircle
              checked={m.completed}
              onPress={() => toggleMilestone(m.id, !m.completed)}
              label={m.title}
              color={TINT.emerald}
            />
            <Text
              style={{
                color: m.completed ? c.subtle : c.text,
                flex: 1,
                fontWeight: "600",
                textDecorationLine: m.completed ? "line-through" : "none",
              }}
            >
              {m.title}
            </Text>
            {m.dueDate ? (
              <Text
                style={{ color: c.subtle, fontSize: 12, fontFamily: FONT.mono }}
              >
                {m.dueDate.slice(5)}
              </Text>
            ) : null}
          </View>
        ))
      ) : (
        <Text style={{ color: c.subtle }}>
          No milestones yet. Add the first step below.
        </Text>
      )}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Field
            placeholder="Add a milestone"
            value={newMs}
            onChangeText={setNewMs}
            onSubmitEditing={addMilestone}
            returnKeyType="done"
          />
        </View>
        <Button
          title="Add"
          variant="soft"
          onPress={addMilestone}
          disabled={!newMs.trim()}
        />
      </View>
      {tasks.length ? (
        <>
          <Text
            style={{
              color: c.subtle,
              fontSize: 12,
              fontWeight: "800",
              letterSpacing: 1,
            }}
          >
            NEXT TASKS
          </Text>
          {tasks.slice(0, 5).map((t) => (
            <Text key={t.id} style={{ color: c.text }}>
              • {t.title}
            </Text>
          ))}
        </>
      ) : null}
      <View style={{ flexDirection: "row", gap: 10 }}>
        {live.status !== "done" ? (
          <Button
            title="Mark done"
            variant="soft"
            onPress={() => update(live.id, { status: "done" })}
            style={{ flex: 1 }}
          />
        ) : (
          <Button
            title="Reopen"
            variant="soft"
            onPress={() => update(live.id, { status: "active" })}
            style={{ flex: 1 }}
          />
        )}
        <Button
          title={live.status === "paused" ? "Resume" : "Pause"}
          variant="outline"
          onPress={() =>
            update(live.id, {
              status: live.status === "paused" ? "active" : "paused",
            })
          }
          style={{ flex: 1 }}
        />
      </View>
      <Button
        title="Delete goal"
        variant="ghost"
        icon={<Trash2 size={15} color={c.danger} />}
        onPress={() =>
          confirmDelete(
            "goal",
            live.title,
            () => {
              remove(live.id);
              onClose();
            },
            "with its milestones",
          )
        }
      />
    </>
  );
}

export default function GoalsScreen() {
  const c = useColors();
  const { items, load, loading, error } = useGoalsStore();
  const openQuickCreate = useUIStore((s) => s.openQuickCreate);
  const [filter, setFilter] = useState<Filter>("active");
  const [open, setOpen] = useState<Goal | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  const count = (s: Filter) =>
    s === "all" ? items.length : items.filter((g) => g.status === s).length;
  const list = items.filter((g) => filter === "all" || g.status === filter);

  return (
    <Screen
      title="Goals"
      onRefresh={load}
      refreshing={loading && items.length > 0}
    >
      <Segmented
        value={filter}
        onChange={setFilter}
        items={[
          { id: "active", label: "Active", count: count("active") },
          { id: "paused", label: "Paused", count: count("paused") },
          { id: "done", label: "Done", count: count("done") },
          { id: "all", label: "All", count: count("all") },
        ]}
      />
      {error ? <ErrorRow text={error} onRetry={load} /> : null}
      {list.length === 0 && !loading ? (
        <Empty
          emoji="🎯"
          title="No goals here"
          text="Set one big goal and break it into milestones."
          action={
            <Button
              title="Add a goal"
              size="sm"
              onPress={() => openQuickCreate("goal")}
            />
          }
        />
      ) : null}
      {list.map((g) => {
        const left = daysLeft(g.deadline);
        const msDone = g.milestones.filter((m) => m.completed).length;
        return (
          <TouchableOpacity
            key={g.id}
            activeOpacity={0.75}
            onPress={() => setOpen(g)}
            accessibilityRole="button"
            accessibilityLabel={`Open goal ${g.title}`}
          >
            <Card padding={16} radius={20}>
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 10 }}
              >
                <Text style={{ fontSize: 18 }}>
                  {CAT_EMOJI[g.category] ?? "🎯"}
                </Text>
                <Text
                  numberOfLines={2}
                  style={{
                    color: c.text,
                    fontSize: 16.5,
                    fontWeight: "800",
                    flex: 1,
                  }}
                >
                  {g.title}
                </Text>
                <Text
                  style={{
                    color: c.text,
                    fontFamily: FONT.monoBold,
                    fontSize: 14,
                  }}
                >
                  {g.progress}%
                </Text>
              </View>
              <ProgressBar pct={g.progress} color={TINT.emerald} height={6} />
              <Text style={{ color: c.subtle, fontSize: 12.5 }}>
                {msDone}/{g.milestones.length} milestones
                {left !== null
                  ? ` · ${left < 0 ? `${-left} days late` : `${left} days left`}`
                  : ""}
              </Text>
            </Card>
          </TouchableOpacity>
        );
      })}
      <Sheet visible={!!open} onClose={() => setOpen(null)} title="Goal">
        {open ? (
          <GoalDetail key={open.id} goal={open} onClose={() => setOpen(null)} />
        ) : null}
      </Sheet>
    </Screen>
  );
}
