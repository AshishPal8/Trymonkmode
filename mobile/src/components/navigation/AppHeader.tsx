import React from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Bell, Sparkles } from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { useColors } from "../../lib/theme";
import { useUserStore } from "../../stores/userStore";
import { useUIStore } from "../../stores/uiStore";

export const HEADER_HEIGHT = 58;

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "M";

/** Top bar like the web's mobile header: logo, page name, bell, avatar. */
export function AppHeader({ title }: { title: string }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const user = useUserStore((s) => s.user);
  const setProfileOpen = useUIStore((s) => s.setProfileOpen);

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        paddingTop: insets.top,
        backgroundColor: c.header,
        borderBottomWidth: 1,
        borderBottomColor: c.border,
      }}
    >
      <View
        style={{
          height: HEADER_HEIGHT,
          flexDirection: "row",
          alignItems: "center",
          paddingHorizontal: 16,
          gap: 12,
        }}
      >
        <View
          style={{
            width: 34,
            height: 34,
            borderRadius: 10,
            backgroundColor: c.primary,
            alignItems: "center",
            justifyContent: "center",
            shadowColor: c.primary,
            shadowOpacity: 0.45,
            shadowRadius: 8,
            shadowOffset: { width: 0, height: 3 },
          }}
        >
          <Sparkles size={17} color="#fff" />
        </View>
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{ color: c.text, fontSize: 16, fontWeight: "800" }}
          >
            {title}
          </Text>
          <Text style={{ color: c.subtle, fontSize: 11, fontWeight: "500" }}>
            TryMonkMode
          </Text>
        </View>
        <TouchableOpacity
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => setProfileOpen(true)}
          style={{ padding: 6 }}
        >
          <Bell size={20} color={c.subtle} />
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => setProfileOpen(true)}
          accessibilityRole="button"
          accessibilityLabel="Profile and settings"
          hitSlop={6}
        >
          {user.avatar ? (
            <Image
              source={{ uri: user.avatar }}
              style={{ width: 38, height: 38, borderRadius: 19 }}
            />
          ) : (
            <LinearGradient
              colors={["#fb7185", "#e11d48"]}
              style={{
                width: 38,
                height: 38,
                borderRadius: 19,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text style={{ color: "#fff", fontWeight: "800", fontSize: 14 }}>
                {initials(user.name || "")}
              </Text>
            </LinearGradient>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}
