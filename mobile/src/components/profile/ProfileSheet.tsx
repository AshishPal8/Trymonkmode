import React from "react";
import { Linking, Switch, Text, TouchableOpacity, View } from "react-native";
import {
  Crown,
  ExternalLink,
  LogOut,
  Moon,
  RefreshCw,
} from "lucide-react-native";
import { FONT, useColors } from "../../lib/theme";
import { useUserStore } from "../../stores/userStore";
import { useUIStore } from "../../stores/uiStore";
import { syncNow, useSyncStore } from "../../lib/offline";
import { Badge, Button, ProgressBar, Sheet } from "../ui/kit";
import { confirm } from "../ui/Dialog";
import { AccentPicker } from "./AccentPicker";
import { useRouter } from "expo-router";
import { useBadgeStore } from "../../stores/socialStores";

const WEB_APP = "https://trymonkmode.in/app";

function Row({
  icon,
  label,
  right,
  onPress,
}: {
  icon: React.ReactNode;
  label: string;
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const c = useColors();
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.7}
      accessibilityRole={onPress ? "button" : undefined}
      style={{
        flexDirection: "row",
        alignItems: "center",
        gap: 12,
        paddingVertical: 13,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      {icon}
      <Text style={{ color: c.text, fontSize: 15, flex: 1, fontWeight: "600" }}>
        {label}
      </Text>
      {right}
    </TouchableOpacity>
  );
}

export function ProfileSheet() {
  const c = useColors();
  const open = useUIStore((s) => s.profileOpen);
  const setOpen = useUIStore((s) => s.setProfileOpen);
  const { user, theme, toggleTheme, logout } = useUserStore();
  const { queue, online, lastSyncedAt } = useSyncStore();
  const isPro = !!user.planTier && user.planTier !== "free";
  const router = useRouter();
  const badges = useBadgeStore();
  const start = user.levelStartXp ?? 0;
  const next = user.nextLevelXp ?? 1000;

  const confirmLogout = async () => {
    const ok = await confirm({
      title: "Sign out?",
      message: queue.length
        ? `${queue.length} offline changes haven't synced yet and will be lost.`
        : "You can sign back in any time.",
      confirmLabel: "Sign out",
      destructive: true,
    });
    if (!ok) return;
    setOpen(false);
    await logout();
  };

  return (
    <Sheet
      visible={open}
      onClose={() => setOpen(false)}
      title="Profile & Settings"
    >
      <View style={{ gap: 4 }}>
        <Text style={{ color: c.text, fontSize: 19, fontWeight: "800" }}>
          {user.name || "Monk"}
        </Text>
        {user.email ? (
          <Text style={{ color: c.subtle, fontSize: 13 }}>{user.email}</Text>
        ) : null}
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            marginTop: 8,
          }}
        >
          <Badge
            label={isPro ? "MONK PRO" : "FREE PLAN"}
            icon={isPro ? <Crown size={11} color={c.primary} /> : undefined}
          />
          <Text
            style={{ color: c.subtle, fontSize: 12, fontFamily: FONT.mono }}
          >
            LVL {user.level} · {user.xp.toLocaleString("en-IN")} XP
          </Text>
        </View>
        <View style={{ marginTop: 8 }}>
          <ProgressBar
            pct={((user.xp - start) / Math.max(1, next - start)) * 100}
          />
        </View>
      </View>

      <TouchableOpacity
        onPress={() => {
          setOpen(false);
          router.push("/(tabs)/badges");
        }}
        accessibilityRole="button"
        style={{
          flexDirection: "row",
          alignItems: "center",
          gap: 12,
          padding: 14,
          borderRadius: 16,
          borderWidth: 1,
          borderColor: c.border,
        }}
      >
        <Text style={{ fontSize: 22 }}>🏅</Text>
        <Text
          style={{ color: c.text, fontSize: 15, fontWeight: "700", flex: 1 }}
        >
          Badges
        </Text>
        <Text style={{ color: c.subtle, fontFamily: FONT.mono, fontSize: 13 }}>
          {badges.total ? `${badges.unlockedCount}/${badges.total}` : "View"} ›
        </Text>
      </TouchableOpacity>

      <AccentPicker />

      <View>
        <Row
          icon={<Moon size={18} color={c.subtle} />}
          label="Dark mode"
          right={
            <Switch
              value={theme === "dark"}
              onValueChange={toggleTheme}
              trackColor={{ true: c.primary }}
              accessibilityLabel="Dark mode"
            />
          }
        />
        <Row
          icon={<RefreshCw size={18} color={c.subtle} />}
          label={
            queue.length
              ? `Sync now (${queue.length} waiting)`
              : "Everything is synced"
          }
          right={
            <Text style={{ color: c.subtle, fontSize: 12 }}>
              {!online
                ? "Offline"
                : lastSyncedAt
                  ? new Date(lastSyncedAt).toLocaleTimeString([], {
                      hour: "numeric",
                      minute: "2-digit",
                    })
                  : ""}
            </Text>
          }
          onPress={queue.length ? () => syncNow() : undefined}
        />
        <Row
          icon={<ExternalLink size={18} color={c.subtle} />}
          label="Open the web app"
          onPress={() => Linking.openURL(WEB_APP)}
        />
      </View>
      <Text style={{ color: c.subtle, fontSize: 12 }}>
        Resources, Analytics and Groups open in the web app for now.
      </Text>
      <Button
        title="Sign out"
        variant="outline"
        icon={<LogOut size={16} color={c.danger} />}
        onPress={confirmLogout}
      />
    </Sheet>
  );
}
