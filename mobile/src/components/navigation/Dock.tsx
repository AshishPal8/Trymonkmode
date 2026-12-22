import React from "react";
import { Linking, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { BottomTabBarProps } from "expo-router/build/react-navigation/bottom-tabs";
import {
  BarChart3,
  BookOpen,
  Bookmark,
  Calendar,
  CheckSquare,
  Clock,
  DollarSign,
  ExternalLink,
  FileText,
  Grid,
  LayoutDashboard,
  Plus,
  Swords,
  Target,
  Trophy,
  UsersRound,
  Zap,
  type LucideIcon,
} from "lucide-react-native";
import { TINT, alpha, useColors } from "../../lib/theme";
import { hapticFeedback } from "../../lib/haptics";
import { useUIStore, type QuickTab } from "../../stores/uiStore";
import { Sheet } from "../ui/kit";

/** Every module, in the web's "All Subsystems" order. `route: null` = web only for now. */
export const MODULES: {
  id: string;
  label: string;
  icon: LucideIcon;
  color: string;
  route: string | null;
}[] = [
  {
    id: "index",
    label: "Dashboard",
    icon: LayoutDashboard,
    color: "#0052ff",
    route: "index",
  },
  {
    id: "tasks",
    label: "Tasks",
    icon: CheckSquare,
    color: TINT.blue,
    route: "tasks",
  },
  {
    id: "calendar",
    label: "Calendar",
    icon: Calendar,
    color: TINT.sky,
    route: "calendar",
  },
  {
    id: "matrix",
    label: "Matrix",
    icon: Grid,
    color: TINT.amber,
    route: "matrix",
  },
  {
    id: "goals",
    label: "Goals",
    icon: Target,
    color: TINT.emerald,
    route: "goals",
  },
  {
    id: "focus",
    label: "Pomodoro",
    icon: Clock,
    color: TINT.rose,
    route: "focus",
  },
  {
    id: "habits",
    label: "Habits",
    icon: Zap,
    color: TINT.amber,
    route: "habits",
  },
  {
    id: "journal",
    label: "Journal",
    icon: BookOpen,
    color: TINT.purple,
    route: "journal",
  },
  {
    id: "notes",
    label: "Notes",
    icon: FileText,
    color: TINT.blue,
    route: "notes",
  },
  {
    id: "resources",
    label: "Resources",
    icon: Bookmark,
    color: TINT.indigo,
    route: null,
  },
  {
    id: "finance",
    label: "Finance",
    icon: DollarSign,
    color: TINT.emerald,
    route: "finance",
  },
  {
    id: "analytics",
    label: "Analytics",
    icon: BarChart3,
    color: TINT.cyan,
    route: null,
  },
  {
    id: "leaderboard",
    label: "Leaderboard",
    icon: Trophy,
    color: TINT.pink,
    route: "leaderboard",
  },
  {
    id: "challenges",
    label: "Challenges",
    icon: Swords,
    color: TINT.orange,
    route: "challenges",
  },
  {
    id: "groups",
    label: "Groups",
    icon: UsersRound,
    color: TINT.teal,
    route: null,
  },
];

/** The + opens the kind of item that fits the page you're on. */
const QUICK_FOR: Record<string, QuickTab> = {
  notes: "note",
  habits: "habit",
  calendar: "event",
  finance: "expense",
  goals: "goal",
};

const WEB_APP = "https://trymonkmode.in/app";

function DockItem({
  label,
  icon: Icon,
  onPress,
  on,
}: {
  label: string;
  icon: LucideIcon;
  onPress: () => void;
  on: boolean;
}) {
  const c = useColors();
  const color = on ? c.primary : c.subtle;
  return (
    <TouchableOpacity
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: on }}
      accessibilityLabel={label}
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        paddingVertical: 6,
      }}
      activeOpacity={0.7}
    >
      <Icon size={19} color={color} strokeWidth={on ? 2.4 : 2} />
      <Text
        style={{
          color,
          fontSize: 10.5,
          marginTop: 3,
          fontWeight: on ? "800" : "600",
        }}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );
}

/** Floating bottom dock like the web: Home · Tasks · + · Journal · Apps. */
export function Dock({ state, navigation }: BottomTabBarProps) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { appsOpen, setAppsOpen, openQuickCreate } = useUIStore();
  const current = state.routes[state.index]?.name;

  const go = (route: string) => {
    hapticFeedback.light();
    navigation.navigate(route as never);
  };

  return (
    <>
      <View
        pointerEvents="box-none"
        style={{
          position: "absolute",
          left: 12,
          right: 12,
          bottom: Math.max(insets.bottom - 6, 12),
        }}
      >
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            paddingHorizontal: 6,
            height: 64,
            borderRadius: 26,
            borderWidth: 1,
            borderColor: c.border,
            backgroundColor: c.isDark
              ? "rgba(11,11,14,0.97)"
              : "rgba(255,255,255,0.97)",
            shadowColor: "#000",
            shadowOpacity: c.isDark ? 0.7 : 0.15,
            shadowRadius: 24,
            shadowOffset: { width: 0, height: 12 },
            elevation: 14,
          }}
        >
          <DockItem
            label="Home"
            icon={LayoutDashboard}
            on={current === "index"}
            onPress={() => go("index")}
          />
          <DockItem
            label="Tasks"
            icon={CheckSquare}
            on={current === "tasks"}
            onPress={() => go("tasks")}
          />
          <View style={{ flex: 1, alignItems: "center" }}>
            <TouchableOpacity
              onPress={() => {
                hapticFeedback.medium();
                openQuickCreate(QUICK_FOR[current ?? ""] ?? "task");
              }}
              accessibilityRole="button"
              accessibilityLabel="Quick create"
              activeOpacity={0.8}
              style={{
                width: 46,
                height: 46,
                borderRadius: 23,
                backgroundColor: c.primary,
                alignItems: "center",
                justifyContent: "center",
                shadowColor: c.primary,
                shadowOpacity: 0.45,
                shadowRadius: 10,
                shadowOffset: { width: 0, height: 4 },
              }}
            >
              <Plus size={22} color="#fff" strokeWidth={2.8} />
            </TouchableOpacity>
          </View>
          <DockItem
            label="Journal"
            icon={BookOpen}
            on={current === "journal"}
            onPress={() => go("journal")}
          />
          <DockItem
            label="Apps"
            icon={Grid}
            on={
              appsOpen || !["index", "tasks", "journal"].includes(current ?? "")
            }
            onPress={() => setAppsOpen(true)}
          />
        </View>
      </View>

      <Sheet
        visible={appsOpen}
        onClose={() => setAppsOpen(false)}
        title="All Subsystems"
        subtitle="Tap to switch module"
      >
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {MODULES.map((m) => {
            const on = m.route === current;
            const Icon = m.icon;
            return (
              <TouchableOpacity
                key={m.id}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={
                  m.route ? m.label : `${m.label}, opens the web app`
                }
                onPress={() => {
                  setAppsOpen(false);
                  if (m.route) go(m.route);
                  else Linking.openURL(WEB_APP);
                }}
                style={{
                  width: "31.4%",
                  alignItems: "center",
                  paddingVertical: 14,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: on ? c.primary : c.border,
                  backgroundColor: on ? c.primarySoft : alpha(c.muted, 0.6),
                }}
              >
                <View
                  style={{
                    padding: 8,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: c.border,
                    backgroundColor: c.card,
                    marginBottom: 8,
                  }}
                >
                  <Icon size={18} color={m.color} />
                </View>
                <Text
                  numberOfLines={1}
                  style={{
                    color: on ? c.primary : c.text,
                    fontSize: 12,
                    fontWeight: on ? "800" : "700",
                  }}
                >
                  {m.label}
                </Text>
                {!m.route ? (
                  <View style={{ position: "absolute", top: 6, right: 6 }}>
                    <ExternalLink size={11} color={c.subtle} />
                  </View>
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}
