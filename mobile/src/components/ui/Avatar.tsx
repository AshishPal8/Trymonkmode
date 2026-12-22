import React from "react";
import { Image, Text } from "react-native";
import { LinearGradient } from "expo-linear-gradient";

const GRADIENTS: [string, string][] = [
  ["#fb7185", "#e11d48"],
  ["#818cf8", "#4f46e5"],
  ["#34d399", "#059669"],
  ["#fbbf24", "#d97706"],
  ["#22d3ee", "#0891b2"],
  ["#c084fc", "#9333ea"],
];

const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("") || "M";

/** Photo, or initials on a colour picked from the name (same person = same colour). */
export function Avatar({
  name,
  uri,
  size = 40,
}: {
  name: string;
  uri?: string | null;
  size?: number;
}) {
  if (uri)
    return (
      <Image
        source={{ uri }}
        style={{ width: size, height: size, borderRadius: size / 2 }}
        accessibilityIgnoresInvertColors
      />
    );
  const g =
    GRADIENTS[
      [...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % GRADIENTS.length
    ];
  return (
    <LinearGradient
      colors={g}
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Text style={{ color: "#fff", fontWeight: "800", fontSize: size * 0.36 }}>
        {initials(name)}
      </Text>
    </LinearGradient>
  );
}
