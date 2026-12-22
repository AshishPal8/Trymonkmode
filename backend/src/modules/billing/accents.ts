// Accent colour themes. Cobalt is the default (free); the rest are Monk Pro.
import { isPaidTier } from "./billing.plans.js";

export const ACCENTS = ["cobalt", "saffron", "ember", "lotus", "amethyst", "matcha", "lagoon", "bronze", "midnight"] as const;
export type Accent = (typeof ACCENTS)[number];
export const DEFAULT_ACCENT: Accent = "cobalt";

/** The accent a user actually gets: Pro accents fall back to cobalt when Pro ends. */
/** Avatar frames (Pro cosmetic). */
export const AVATAR_FRAMES = ["none", "glow", "gold", "flame", "aurora", "lotus"] as const;
export type AvatarFrame = (typeof AVATAR_FRAMES)[number];

export const effectiveAccent = (accent: string | null | undefined, planTier: string): Accent =>
  isPaidTier(planTier) && ACCENTS.includes(accent as Accent) ? (accent as Accent) : DEFAULT_ACCENT;
