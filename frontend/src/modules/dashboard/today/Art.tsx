import React from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/** Pictures in /public/dashboard (384px WebP, transparent). */
export type ArtName = "steps-shoe" | "steps-done" | "sleep-moon" | "sleep-tired" | "quest-trophy" | "panther-hi" | "day-star";

/** A decorative dashboard picture. `size` is in pixels. */
export function Art({ name, size, className }: { name: ArtName; size: number; className?: string }) {
  return (
    <Image
      src={`/dashboard/${name}.webp`}
      alt=""
      aria-hidden
      width={size}
      height={size}
      draggable={false}
      className={cn("select-none pointer-events-none drop-shadow-[0_8px_16px_rgba(0,0,0,0.25)]", className)}
    />
  );
}
