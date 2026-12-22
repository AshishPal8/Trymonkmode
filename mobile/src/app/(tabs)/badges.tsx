import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { FONT, TINT, alpha, useColors } from "../../lib/theme";
import { useBadgeStore, type Badge } from "../../stores/socialStores";
import {
  Card,
  ProgressBar,
  Screen,
  Segmented,
  Sheet,
} from "../../components/ui/kit";

const RARITY: Record<Badge["rarity"], { label: string; color: string }> = {
  common: { label: "Common", color: "#a1a1aa" },
  rare: { label: "Rare", color: TINT.blue },
  epic: { label: "Epic", color: TINT.violet },
  legendary: { label: "Legendary", color: TINT.amber },
};

export default function BadgesScreen() {
  const c = useColors();
  const { items, unlockedCount, total, load } = useBadgeStore();
  const [filter, setFilter] = useState<"all" | "unlocked" | "locked">("all");
  const [open, setOpen] = useState<Badge | null>(null);

  useEffect(() => {
    load();
  }, [load]);

  // Unlocked first, then the ones you're closest to.
  const list = items
    .filter((b) =>
      filter === "all"
        ? true
        : filter === "unlocked"
          ? !!b.unlockedAt
          : !b.unlockedAt,
    )
    .sort(
      (a, b) =>
        Number(!!b.unlockedAt) - Number(!!a.unlockedAt) ||
        b.progress - a.progress,
    );

  return (
    <Screen title="Badges" onRefresh={load}>
      <Card padding={16} radius={20}>
        <View style={{ flexDirection: "row", alignItems: "baseline", gap: 6 }}>
          <Text
            style={{ color: c.text, fontSize: 28, fontFamily: FONT.monoBold }}
          >
            {unlockedCount}
          </Text>
          <Text style={{ color: c.subtle, fontSize: 14 }}>
            of {total} badges unlocked
          </Text>
        </View>
        <ProgressBar
          pct={total ? (unlockedCount / total) * 100 : 0}
          color={TINT.amber}
          height={6}
        />
      </Card>

      <Segmented
        value={filter}
        onChange={setFilter}
        items={[
          { id: "all", label: "All" },
          { id: "unlocked", label: "Unlocked", count: unlockedCount },
          { id: "locked", label: "Locked" },
        ]}
      />

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {list.map((b) => {
          const got = !!b.unlockedAt;
          const r = RARITY[b.rarity] ?? RARITY.common;
          return (
            <TouchableOpacity
              key={b.id}
              onPress={() => setOpen(b)}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityLabel={`${b.title}, ${got ? "unlocked" : `${Math.round(b.progress)}% there`}`}
              style={{
                width: "31.5%",
                alignItems: "center",
                gap: 6,
                paddingVertical: 14,
                paddingHorizontal: 6,
                borderRadius: 18,
                borderWidth: 1,
                borderColor: got ? alpha(r.color, 0.5) : c.border,
                backgroundColor: got
                  ? alpha(r.color, 0.08)
                  : c.isDark
                    ? "#0e0e12"
                    : "#fff",
              }}
            >
              <Text style={{ fontSize: 30, opacity: got ? 1 : 0.35 }}>
                {b.emoji}
              </Text>
              <Text
                numberOfLines={2}
                style={{
                  color: got ? c.text : c.subtle,
                  fontSize: 12,
                  fontWeight: "700",
                  textAlign: "center",
                }}
              >
                {b.title}
              </Text>
              {got ? (
                <Text
                  style={{ color: r.color, fontSize: 10.5, fontWeight: "800" }}
                >
                  {r.label.toUpperCase()}
                </Text>
              ) : (
                <View style={{ alignSelf: "stretch", paddingHorizontal: 8 }}>
                  <ProgressBar pct={b.progress} color={r.color} height={4} />
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      <Sheet
        visible={!!open}
        onClose={() => setOpen(null)}
        title={open?.title ?? ""}
      >
        {open ? (
          <View style={{ alignItems: "center", gap: 10, paddingVertical: 6 }}>
            <Text style={{ fontSize: 56, opacity: open.unlockedAt ? 1 : 0.4 }}>
              {open.emoji}
            </Text>
            <Text
              style={{
                color: (RARITY[open.rarity] ?? RARITY.common).color,
                fontWeight: "800",
                fontSize: 12,
                letterSpacing: 1,
              }}
            >
              {(RARITY[open.rarity] ?? RARITY.common).label.toUpperCase()}
            </Text>
            <Text style={{ color: c.text, fontSize: 15, textAlign: "center" }}>
              {open.description}
            </Text>
            {open.unlockedAt ? (
              <Text style={{ color: TINT.emerald, fontWeight: "700" }}>
                Unlocked{" "}
                {new Date(open.unlockedAt).toLocaleDateString("en-IN", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                })}
              </Text>
            ) : (
              <View style={{ alignSelf: "stretch", gap: 6 }}>
                <ProgressBar
                  pct={open.progress}
                  color={(RARITY[open.rarity] ?? RARITY.common).color}
                />
                <Text
                  style={{
                    color: c.subtle,
                    textAlign: "center",
                    fontFamily: FONT.mono,
                    fontSize: 13,
                  }}
                >
                  {open.current} / {open.threshold} {open.unit}
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}
