"use client";

import React, { useId } from "react";

// Glass geometry (viewBox 0 0 120 160). The water lives inside INNER.
const OUTER = "M10 12 L23 146 Q24 154 32 154 L88 154 Q96 154 97 146 L110 12 Z";
const INNER = "M16 17 L28 142 Q29 148 35 148 L85 148 Q91 148 92 142 L104 17 Z";
const BOTTOM = 146; // water floor
const FULL = 122; // height of a full glass of water (leaves a little room at the rim)

/** x of the glass's inner left wall at height y (the wall is a straight slope). */
const leftWall = (y: number) => 16 + ((y - 17) * 12) / 125;

/**
 * A glossy glass split into `goal` parts. The water rises one part per glass
 * drunk, with a gentle wave and a few bubbles.
 */
export function WaterGlass({ filled, goal }: { filled: number; goal: number }) {
  const id = useId().replace(/:/g, "");
  const ratio = Math.min(filled / goal, 1);
  const level = filled > 0 ? BOTTOM - ratio * FULL : BOTTOM + 8; // y of the surface
  const depth = BOTTOM - level;
  const surfaceHalfWidth = 60 - leftWall(Math.min(level, BOTTOM)) - 1;

  return (
    <svg viewBox="0 0 120 160" className="w-full h-full text-foreground overflow-visible" aria-hidden>
      <defs>
        <clipPath id={`${id}-in`}>
          <path d={INNER} />
        </clipPath>
        <linearGradient id={`${id}-water`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#7dd3fc" />
          <stop offset="0.45" stopColor="#38bdf8" />
          <stop offset="1" stopColor="#0369a1" />
        </linearGradient>
        <linearGradient id={`${id}-side`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#0c4a6e" stopOpacity="0.45" />
          <stop offset="0.25" stopColor="#0c4a6e" stopOpacity="0" />
          <stop offset="0.75" stopColor="#0c4a6e" stopOpacity="0" />
          <stop offset="1" stopColor="#0c4a6e" stopOpacity="0.5" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.16" />
          <stop offset="0.3" stopColor="currentColor" stopOpacity="0.04" />
          <stop offset="0.7" stopColor="currentColor" stopOpacity="0.03" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.14" />
        </linearGradient>
        <linearGradient id={`${id}-edge`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.55" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0.25" />
        </linearGradient>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.75" />
          <stop offset="0.6" stopColor="#fff" stopOpacity="0.25" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <filter id={`${id}-blur`} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="2.5" />
        </filter>
      </defs>

      {/* Blue glow on the table once there's water */}
      {filled > 0 && <ellipse cx="60" cy="154" rx="34" ry="5" fill="#38bdf8" opacity={0.15 + ratio * 0.35} filter={`url(#${id}-blur)`} />}
      {/* Shadow on the table */}
      <ellipse cx="60" cy="157" rx="40" ry="3.5" fill="#000" opacity="0.28" filter={`url(#${id}-blur)`} />

      {/* Glass body */}
      <path d={OUTER} fill={`url(#${id}-glass)`} />

      {/* Water */}
      <g clipPath={`url(#${id}-in)`}>
        <g style={{ transform: `translateY(${level}px)`, transition: "transform 700ms cubic-bezier(.34,1.3,.64,1)" }}>
          <rect x="0" y="2" width="120" height="170" fill={`url(#${id}-water)`} />
          <rect x="0" y="2" width="120" height="170" fill={`url(#${id}-side)`} />
          {/* Back wave (lighter, slower) and front wave */}
          <ellipse cx="60" cy="4" rx={surfaceHalfWidth} ry="4" fill="#e0f2fe" opacity="0.9" />
          <ellipse cx="60" cy="4.6" rx={surfaceHalfWidth - 3} ry="2.6" fill="#7dd3fc" />
          <ellipse cx="60" cy="4.6" rx={surfaceHalfWidth - 10} ry="1.6" fill="#fff" opacity="0.35">
            <animate attributeName="rx" values={`${surfaceHalfWidth - 14};${surfaceHalfWidth - 6};${surfaceHalfWidth - 14}`} dur="3s" repeatCount="indefinite" />
          </ellipse>
          {/* Bubbles */}
          {depth > 20 &&
            [
              { x: 44, r: 1.6, dur: 3.2, delay: 0 },
              { x: 70, r: 1.2, dur: 2.6, delay: 1.1 },
              { x: 58, r: 2, dur: 3.8, delay: 2 },
            ].map((b) => (
              <circle key={b.x} cx={b.x} cy={depth} r={b.r} fill="#fff" opacity="0">
                <animate attributeName="cy" from={depth} to="8" dur={`${b.dur}s`} begin={`${b.delay}s`} repeatCount="indefinite" />
                <animate attributeName="opacity" values="0;0.7;0" dur={`${b.dur}s`} begin={`${b.delay}s`} repeatCount="indefinite" />
              </circle>
            ))}
        </g>
      </g>

      {/* One mark per glass, on the left wall */}
      {Array.from({ length: goal - 1 }, (_, i) => {
        const y = BOTTOM - ((i + 1) / goal) * FULL;
        const x = leftWall(y);
        return <line key={i} x1={x + 1} y1={y} x2={x + 9} y2={y} stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" strokeLinecap="round" />;
      })}

      {/* Thick glass bottom */}
      <path d="M24 146 Q24 154 32 154 L88 154 Q96 154 96 146 Q60 152 24 146 Z" fill="currentColor" opacity="0.12" />

      {/* Outline and rim */}
      <path d={OUTER} fill="none" stroke={`url(#${id}-edge)`} strokeWidth="1.6" strokeLinejoin="round" />
      <ellipse cx="60" cy="12" rx="50" ry="4.5" fill="currentColor" fillOpacity="0.06" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
      <path d="M10 12 A50 4.5 0 0 0 110 12" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.6" />

      {/* Shine: a long streak on the left, a thin one on the right */}
      <path d="M18 20 L25 20 L35 138 L31 140 Z" fill={`url(#${id}-shine)`} />
      <path d="M27 24 L28.5 24 L36 110 L35 110 Z" fill="#fff" opacity="0.35" />
      <path d="M99 26 L101 26 L93 120 L92 120 Z" fill="#fff" opacity="0.3" />
      <ellipse cx="38" cy="11" rx="12" ry="1.3" fill="#fff" opacity="0.55" />
    </svg>
  );
}
