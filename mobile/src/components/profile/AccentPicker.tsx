import React from "react";
import { Text, TouchableOpacity, View } from "react-native";
import { Check, Crown } from "lucide-react-native";
import { ACCENTS, useColors } from "../../lib/theme";
import { useUserStore } from "../../stores/userStore";
import { apiErrorMessage } from "../../lib/api";
import { toast } from "../ui/Toast";

const NAMES: Record<string, string> = {
  cobalt: "Cobalt",
  saffron: "Saffron",
  ember: "Ember",
  lotus: "Lotus",
  amethyst: "Amethyst",
  matcha: "Matcha",
  lagoon: "Lagoon",
  bronze: "Bronze",
  midnight: "Midnight",
};

/** Colour theme, same 9 as the web. Pro unlocks all but Cobalt. */
export function AccentPicker() {
  const c = useColors();
  const user = useUserStore((s) => s.user);
  const updateProfile = useUserStore((s) => s.updateProfile);
  const isPro = !!user.planTier && user.planTier !== "free";
  // Free users always see Cobalt selected, matching the colours the app shows them.
  const current = isPro ? user.accent || "cobalt" : "cobalt";

  const pick = async (id: string) => {
    if (id !== "cobalt" && !isPro)
      return toast.error(
        "Colour themes are part of Monk Pro. Upgrade on the web.",
      );
    const before = current;
    try {
      await updateProfile({ accent: id });
    } catch (err) {
      useUserStore.setState({
        user: { ...useUserStore.getState().user, accent: before },
      });
      toast.error(apiErrorMessage(err, "Couldn't change the theme."));
    }
  };

  return (
    <View style={{ gap: 10 }}>
      <View
        style={{
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text style={{ color: c.text, fontSize: 15, fontWeight: "700" }}>
          Colour theme
        </Text>
        {!isPro ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
            <Crown size={12} color={c.primary} />
            <Text style={{ color: c.primary, fontSize: 12, fontWeight: "700" }}>
              Pro
            </Text>
          </View>
        ) : null}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12 }}>
        {Object.entries(ACCENTS).map(([id, a]) => {
          const on = current === id;
          const locked = id !== "cobalt" && !isPro;
          return (
            <TouchableOpacity
              key={id}
              onPress={() => pick(id)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={`${NAMES[id]} theme${locked ? ", Pro" : ""}`}
              style={{
                alignItems: "center",
                width: 56,
                gap: 5,
                opacity: locked ? 0.45 : 1,
              }}
            >
              <View
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: c.isDark ? a.dark : a.light,
                  alignItems: "center",
                  justifyContent: "center",
                  borderWidth: on ? 3 : 0,
                  borderColor: c.text,
                }}
              >
                {on ? <Check size={18} color="#fff" strokeWidth={3} /> : null}
              </View>
              <Text
                style={{
                  color: on ? c.text : c.subtle,
                  fontSize: 11,
                  fontWeight: on ? "800" : "600",
                }}
              >
                {NAMES[id]}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}
