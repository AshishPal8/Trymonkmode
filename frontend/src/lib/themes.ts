// Accent colour themes. Cobalt (blue) is the free default; the rest are
// Monk Pro. The actual colours live in globals.css ([data-accent="…"]).

export type AccentId = "cobalt" | "saffron" | "ember" | "lotus" | "amethyst" | "matcha" | "lagoon" | "bronze" | "midnight";

export interface AccentTheme {
  id: AccentId;
  name: string;
  /** One line on the mood of the colour. */
  vibe: string;
  /** Light / dark shades, for the picker swatch. */
  swatch: [string, string];
  pro: boolean;
}

export const ACCENT_THEMES: AccentTheme[] = [
  { id: "cobalt", name: "Cobalt", vibe: "Classic deep-work blue", swatch: ["#0052ff", "#0052ff"], pro: false },
  { id: "saffron", name: "Saffron Robe", vibe: "The monk's own colour", swatch: ["#c2410c", "#cd4b0e"], pro: true },
  { id: "ember", name: "Ember", vibe: "Fire for hard days", swatch: ["#dc2626", "#df2f2f"], pro: true },
  { id: "lotus", name: "Lotus", vibe: "Calm, quiet bloom", swatch: ["#db2777", "#db2777"], pro: true },
  { id: "amethyst", name: "Amethyst", vibe: "Night-owl focus", swatch: ["#7c3aed", "#8a54f1"], pro: true },
  { id: "matcha", name: "Matcha", vibe: "Fresh and steady", swatch: ["#15803d", "#168740"], pro: true },
  { id: "lagoon", name: "Lagoon", vibe: "Cool, clear water", swatch: ["#0e7490", "#0d809c"], pro: true },
  { id: "bronze", name: "Temple Bronze", vibe: "Warm, old gold", swatch: ["#a16207", "#a56707"], pro: true },
  { id: "midnight", name: "Midnight Indigo", vibe: "Late-night clarity", swatch: ["#4f46e5", "#6463ed"], pro: true },
];

export const DEFAULT_ACCENT: AccentId = "cobalt";
export const ACCENT_STORAGE_KEY = "trymonk_accent";

export const isAccentId = (v: unknown): v is AccentId => ACCENT_THEMES.some((t) => t.id === v);

/** Paints the app in an accent (null = back to the default blue). */
export function applyAccent(id: AccentId | null) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  if (!id || id === DEFAULT_ACCENT) root.removeAttribute("data-accent");
  else root.setAttribute("data-accent", id);
}
