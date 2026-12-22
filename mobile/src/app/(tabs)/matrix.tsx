import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import type { Quadrant, TaskItem } from "../../lib/types";
import { PRIORITY_COLOR, TINT, alpha, useColors } from "../../lib/theme";
import { useTaskStore } from "../../stores/taskStore";
import { Card, CheckCircle, Screen, Sheet } from "../../components/ui/kit";

const QUADS: {
  id: Quadrant;
  title: string;
  hint: string;
  color: string;
  priority: "P1" | "P2" | "P3" | "P4";
}[] = [
  {
    id: "urgent-important",
    title: "Do first",
    hint: "Urgent & important",
    color: TINT.rose,
    priority: "P1",
  },
  {
    id: "notUrgent-important",
    title: "Schedule",
    hint: "Important, not urgent",
    color: TINT.blue,
    priority: "P2",
  },
  {
    id: "urgent-notImportant",
    title: "Delegate",
    hint: "Urgent, not important",
    color: TINT.amber,
    priority: "P3",
  },
  {
    id: "notUrgent-notImportant",
    title: "Drop",
    hint: "Neither",
    color: "#71717a",
    priority: "P4",
  },
];

export default function MatrixScreen() {
  const c = useColors();
  const { tasks, load, toggle, update } = useTaskStore();
  const [moving, setMoving] = useState<TaskItem | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  const open = tasks.filter((t) => !t.completed);
  return (
    <Screen title="Matrix" onRefresh={load}>
      {QUADS.map((q) => {
        const list = open.filter((t) => t.quadrant === q.id);
        return (
          <Card key={q.id} tint={q.color} padding={16}>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <View>
                <Text
                  style={{ color: q.color, fontSize: 16, fontWeight: "800" }}
                >
                  {q.title}
                </Text>
                <Text style={{ color: c.subtle, fontSize: 12 }}>{q.hint}</Text>
              </View>
              <View
                style={{
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                  borderRadius: 8,
                  backgroundColor: alpha(q.color, 0.16),
                }}
              >
                <Text style={{ color: q.color, fontWeight: "800" }}>
                  {list.length}
                </Text>
              </View>
            </View>
            {list.length ? (
              list.slice(0, 12).map((t) => (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setMoving(t)}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel={`Move ${t.title}`}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                    paddingVertical: 8,
                  }}
                >
                  <CheckCircle
                    checked={false}
                    onPress={() => toggle(t.id)}
                    label={`Mark ${t.title} done`}
                    size={20}
                  />
                  <View
                    style={{
                      width: 6,
                      height: 6,
                      borderRadius: 3,
                      backgroundColor: PRIORITY_COLOR[t.priority],
                    }}
                  />
                  <Text
                    numberOfLines={1}
                    style={{ color: c.text, flex: 1, fontWeight: "600" }}
                  >
                    {t.title}
                  </Text>
                </TouchableOpacity>
              ))
            ) : (
              <Text style={{ color: c.subtle, fontSize: 13 }}>Empty</Text>
            )}
          </Card>
        );
      })}
      <Sheet
        visible={!!moving}
        onClose={() => setMoving(null)}
        title="Move to"
        subtitle={moving?.title}
      >
        {QUADS.map((q) => (
          <TouchableOpacity
            key={q.id}
            onPress={() => {
              if (moving)
                update(moving.id, { quadrant: q.id, priority: q.priority });
              setMoving(null);
            }}
            style={{
              padding: 14,
              borderRadius: 14,
              borderWidth: 1,
              borderColor: moving?.quadrant === q.id ? q.color : c.border,
              backgroundColor: alpha(q.color, 0.08),
            }}
          >
            <Text style={{ color: q.color, fontWeight: "800" }}>{q.title}</Text>
            <Text style={{ color: c.subtle, fontSize: 12 }}>{q.hint}</Text>
          </TouchableOpacity>
        ))}
      </Sheet>
    </Screen>
  );
}
