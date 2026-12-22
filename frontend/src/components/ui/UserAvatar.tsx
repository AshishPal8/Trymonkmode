"use client";

import React, { useState, useMemo } from "react";

export interface UserAvatarProps {
  name?: string;
  avatarUrl?: string | null;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
  /** Pro cosmetic ring: "glow" | "gold" | "flame" | "aurora" | "lotus" ("none" = plain). */
  frame?: string;
}

/** The ring behind the avatar for each frame. */
export const AVATAR_FRAMES: Record<string, { label: string; ring: string }> = {
  none: { label: "None", ring: "" },
  glow: { label: "Glow", ring: "bg-primary shadow-[0_0_12px_-1px_var(--primary)]" },
  gold: { label: "Gold", ring: "bg-gradient-to-br from-amber-200 via-amber-500 to-yellow-700 shadow-[0_0_10px_-2px_rgba(245,158,11,0.8)]" },
  flame: { label: "Flame", ring: "bg-gradient-to-t from-red-600 via-orange-500 to-yellow-300 shadow-[0_0_12px_-2px_rgba(249,115,22,0.8)]" },
  aurora: { label: "Aurora", ring: "bg-gradient-to-tr from-emerald-400 via-sky-500 to-fuchsia-500 shadow-[0_0_12px_-2px_rgba(56,189,248,0.7)]" },
  lotus: { label: "Lotus", ring: "bg-gradient-to-br from-pink-300 via-rose-400 to-amber-300 shadow-[0_0_10px_-2px_rgba(244,114,182,0.7)]" },
};

const GRADIENT_PALETTES = [
  "from-[#0052FF] to-[#3B82F6] text-white shadow-blue-500/20", // Blue
  "from-[#7C3AED] to-[#A855F7] text-white shadow-purple-500/20", // Violet
  "from-[#059669] to-[#10B981] text-white shadow-emerald-500/20", // Emerald
  "from-[#E11D48] to-[#FB7185] text-white shadow-rose-500/20", // Rose
  "from-[#D97706] to-[#F59E0B] text-white shadow-amber-500/20", // Amber
  "from-[#4F46E5] to-[#6366F1] text-white shadow-indigo-500/20", // Indigo
  "from-[#0284C7] to-[#38BDF8] text-white shadow-sky-500/20", // Sky
  "from-[#0D9488] to-[#14B8A6] text-white shadow-teal-500/20", // Teal
];

export function getInitials(name?: string): string {
  if (!name || !name.trim()) return "TM";

  // If email passed, clean it
  const cleanName = name.includes("@") ? name.split("@")[0] : name;
  const parts = cleanName
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);

  if (parts.length === 0) return "TM";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function UserAvatar({ frame, ...props }: UserAvatarProps) {
  const ring = frame ? AVATAR_FRAMES[frame]?.ring : "";
  if (!ring) return <AvatarFace {...props} />;
  const radius = { xs: "rounded-[10px]", sm: "rounded-[14px]", md: "rounded-[18px]", lg: "rounded-[18px]", xl: "rounded-[26px]" }[props.size ?? "sm"];
  return (
    <span className={`inline-flex shrink-0 p-[2px] ${radius} ${ring}`}>
      <AvatarFace {...props} />
    </span>
  );
}

function AvatarFace({
  name = "",
  avatarUrl,
  size = "sm",
  className = "",
}: Omit<UserAvatarProps, "frame">) {
  const [imgError, setImgError] = useState(false);

  const initials = useMemo(() => getInitials(name), [name]);

  // Deterministic gradient selection based on user's name
  const gradientClass = useMemo(() => {
    let hash = 0;
    const str = name || initials || "TryMonk";
    for (let i = 0; i < str.length; i++) {
      hash = str.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % GRADIENT_PALETTES.length;
    return GRADIENT_PALETTES[index];
  }, [name, initials]);

  // Size styling map
  const sizeClasses = {
    xs: "w-6 h-6 text-[10px] rounded-lg",
    sm: "w-8 h-8 text-xs font-bold rounded-xl",
    md: "w-10 h-10 text-sm font-bold rounded-2xl",
    lg: "w-14 h-14 text-lg font-bold rounded-2xl",
    xl: "w-20 h-20 text-2xl font-bold rounded-3xl",
  };

  const hasValidImage = Boolean(avatarUrl && avatarUrl.trim() && !imgError);

  if (hasValidImage) {
    return (
      <div
        className={`relative shrink-0 overflow-hidden shadow-sm ${sizeClasses[size]} ${className}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarUrl!}
          alt={name || "User Avatar"}
          draggable={false}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover border border-white/10 dark:border-white/5 no-drag select-none pointer-events-none"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 flex items-center justify-center font-bold tracking-tight bg-linear-to-br select-none shadow-sm border border-white/20 dark:border-white/10 ${gradientClass} ${sizeClasses[size]} ${className}`}
      title={name || "User"}
    >
      {/* Specular gloss highlight */}
      <div className="absolute inset-0 bg-linear-to-t from-transparent via-white/10 to-white/25 pointer-events-none rounded-[inherit]" />
      <span className="relative z-10 drop-shadow-xs">{initials}</span>
    </div>
  );
}
