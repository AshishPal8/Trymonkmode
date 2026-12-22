import { Platform } from "react-native";
import { useUserStore } from "../stores/userStore";

/** Same accent colours as the web app (Pro themes; "cobalt" is the free default). */
export const ACCENTS: Record<string, { light: string; dark: string }> = {
  cobalt: { light: "#0052ff", dark: "#0052ff" },
  saffron: { light: "#c2410c", dark: "#cd4b0e" },
  ember: { light: "#dc2626", dark: "#df2f2f" },
  lotus: { light: "#db2777", dark: "#db2777" },
  amethyst: { light: "#7c3aed", dark: "#8a54f1" },
  matcha: { light: "#15803d", dark: "#168740" },
  lagoon: { light: "#0e7490", dark: "#0d809c" },
  bronze: { light: "#a16207", dark: "#a56707" },
  midnight: { light: "#4f46e5", dark: "#6463ed" },
};

// Matches the web's globals.css (.ios-card, --muted, --border …).
const BASE = {
  light: {
    bg: "#f8f9fa",
    card: "#ffffff",
    cardFrom: "rgba(255,255,255,0.95)",
    cardTo: "rgba(246,248,252,0.9)",
    muted: "#f1f3f5",
    text: "#000000",
    subtle: "#52525b",
    border: "rgba(0,0,0,0.08)",
    highlight: "rgba(255,255,255,0.95)",
    danger: "#e11d48",
    success: "#059669",
    warning: "#d97706",
    overlay: "rgba(0,0,0,0.45)",
    header: "#f8f9fa",
  },
  dark: {
    bg: "#000000",
    card: "#0b0b0e",
    cardFrom: "rgba(24,24,30,0.96)",
    cardTo: "rgba(10,10,14,0.98)",
    muted: "#141419",
    text: "#ffffff",
    subtle: "#a1a1aa",
    border: "rgba(255,255,255,0.12)",
    highlight: "rgba(255,255,255,0.14)",
    danger: "#fb7185",
    success: "#34d399",
    warning: "#fbbf24",
    overlay: "rgba(0,0,0,0.72)",
    header: "#000000",
  },
};

export type Colors = (typeof BASE)["dark"] & {
  primary: string;
  primarySoft: string;
  onPrimary: string;
  isDark: boolean;
};

/** `#rrggbb` + alpha (0–1) → rgba string. */
export function alpha(hex: string, a: number) {
  const h = hex.replace("#", "");
  const n = parseInt(
    h.length === 3
      ? h
          .split("")
          .map((x) => x + x)
          .join("")
      : h,
    16,
  );
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

export function colorsFor(
  mode: "dark" | "light",
  accent?: string | null,
): Colors {
  const a = ACCENTS[accent || "cobalt"] ?? ACCENTS.cobalt;
  const primary = mode === "dark" ? a.dark : a.light;
  return {
    ...BASE[mode],
    primary,
    primarySoft: alpha(primary, 0.12),
    onPrimary: "#ffffff",
    isDark: mode === "dark",
  };
}

/** True when the user is on any paid plan. */
export function isProTier(planTier?: string | null): boolean {
  return !!planTier && planTier !== "free";
}

/** Theme colours for the signed-in user (light/dark + their accent).
 *  Colour themes are Pro-only, so free users always get Cobalt,
 *  even if a Pro accent is still saved on their account. */
export function useColors(): Colors {
  const theme = useUserStore((s) => s.theme);
  const accent = useUserStore((s) => s.user.accent);
  const isPro = useUserStore((s) => isProTier(s.user.planTier));
  return colorsFor(theme, isPro ? accent : "cobalt");
}

export const PRIORITY_COLOR: Record<string, string> = {
  P1: "#ef4444",
  P2: "#f59e0b",
  P3: "#3b82f6",
  P4: "#71717a",
};

/** Tailwind colours the web uses for module icons. */
export const TINT = {
  blue: "#3b82f6",
  sky: "#0ea5e9",
  amber: "#f59e0b",
  emerald: "#10b981",
  rose: "#f43f5e",
  purple: "#a855f7",
  indigo: "#6366f1",
  cyan: "#06b6d4",
  pink: "#ec4899",
  orange: "#f97316",
  teal: "#14b8a6",
  violet: "#8b5cf6",
};

/** Fonts loaded in the root layout (web uses Geist Mono for numbers, Caveat in the journal). */
export const FONT = {
  mono: "GeistMono_600SemiBold",
  monoBold: "GeistMono_700Bold",
  hand: "Caveat_500Medium",
  handBold: "Caveat_700Bold",
  system: Platform.select({ ios: "System", default: undefined }),
};
