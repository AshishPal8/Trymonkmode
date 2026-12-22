"use client";

import React from "react";

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function under1000(n: number): string {
  const h = Math.floor(n / 100);
  const r = n % 100;
  const rest = r < 20 ? ONES[r] : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` ${ONES[r % 10]}` : ""}`;
  return [h ? `${ONES[h]} Hundred` : "", rest].filter(Boolean).join(" ");
}

/** 125000 → "One Lakh Twenty Five Thousand" (Indian numbering). */
export function rupeesInWords(amount: number): string {
  let n = Math.floor(amount);
  if (!n) return "";
  const parts: string[] = [];
  for (const [size, name] of [[10_000_000, "Crore"], [100_000, "Lakh"], [1000, "Thousand"]] as const) {
    if (n >= size) {
      parts.push(`${size === 10_000_000 ? rupeesInWords(Math.floor(n / size)) : under1000(Math.floor(n / size))} ${name}`);
      n %= size;
    }
  }
  if (n) parts.push(under1000(n));
  return parts.join(" ");
}

/** Keeps digits and one dot, at most 2 decimals and 9 whole digits. */
function clean(raw: string): string {
  const s = raw.replace(/[^\d.]/g, "");
  const [whole = "", ...rest] = s.split(".");
  const w = whole.replace(/^0+(?=\d)/, "").slice(0, 9);
  return rest.length ? `${w || "0"}.${rest.join("").slice(0, 2)}` : w;
}

/** "125000.5" → "1,25,000.5" while typing. */
function withCommas(v: string): string {
  if (!v) return "";
  const [whole, dec] = v.split(".");
  const formatted = Number(whole || 0).toLocaleString("en-IN");
  return dec !== undefined ? `${formatted}.${dec}` : formatted;
}

/**
 * The big "₹ 1,000" amount box, like a payments app: centred, no box, just
 * a line under it. `value` is the plain number as a string ("1000.5").
 */
export function AmountInput({
  value,
  onChange,
  tone = "expense",
  autoFocus = true,
}: {
  value: string;
  onChange: (value: string) => void;
  tone?: "expense" | "income";
  autoFocus?: boolean;
}) {
  const shown = withCommas(value);
  const words = rupeesInWords(Number(value) || 0);
  const accent = tone === "expense" ? "#FF5C39" : "#22C55E";
  // ₹ and the number share one size; very long amounts step down so they still fit.
  const fontSize = shown.length > 9 ? 42 : 56;

  return (
    <div className="flex flex-col items-center py-2">
      <label
        className="group flex items-center justify-center gap-1.5 h-[76px] border-b-2 border-muted-foreground/25 focus-within:border-[color:var(--accent)] transition-colors px-2 pb-1 max-w-full cursor-text"
        style={{ "--accent": accent } as React.CSSProperties}
      >
        <span className="font-bold leading-none transition-colors" style={{ fontSize, color: value ? accent : undefined }}>
          ₹
        </span>
        <input
          autoFocus={autoFocus}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          aria-label="Amount in rupees"
          required
          placeholder="0"
          value={shown}
          onChange={(e) => {
            const next = clean(e.target.value);
            onChange(next);
            // Each new digit gives the number a small bounce.
            if (next.length > value.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
              e.currentTarget.animate([{ transform: "scale(0.94)" }, { transform: "scale(1.05)" }, { transform: "scale(1)" }], { duration: 180, easing: "ease-out" });
            }
          }}
          onFocus={(e) => {
            const el = e.currentTarget;
            requestAnimationFrame(() => el.setSelectionRange(el.value.length, el.value.length));
          }}
          style={{ fontSize, width: `${Math.max(shown.length || 1, 1) + 0.6}ch` }}
          className="min-w-[1.6ch] max-w-[13ch] bg-transparent border-0 outline-none p-0 leading-none font-bold tabular-nums text-foreground placeholder:text-muted-foreground/40 origin-center"
        />
      </label>
      <p className="h-4 mt-1.5 text-[11px] font-medium text-muted-foreground text-center">
        {words ? `${words} rupees` : "Enter amount"}
      </p>
    </div>
  );
}

/** Expense / Income switch with a sliding pill. */
export function TypeToggle({ value, onChange }: { value: "expense" | "income"; onChange: (v: "expense" | "income") => void }) {
  return (
    <div role="radiogroup" aria-label="Type" className="relative grid grid-cols-2 p-1 rounded-2xl bg-muted/60 border border-border/60">
      <span
        aria-hidden
        className="absolute top-1 bottom-1 left-1 w-[calc(50%-4px)] rounded-xl shadow-sm transition-all duration-300 ease-out"
        style={{ transform: value === "income" ? "translateX(100%)" : undefined, backgroundColor: value === "expense" ? "#FF5C39" : "#22C55E" }}
      />
      {(["expense", "income"] as const).map((t) => (
        <button
          key={t}
          type="button"
          role="radio"
          aria-checked={value === t}
          onClick={() => onChange(t)}
          className={`relative z-10 py-2 rounded-xl text-xs font-bold transition-colors cursor-pointer ${value === t ? "text-white" : "text-muted-foreground hover:text-foreground"}`}
        >
          {t === "expense" ? "Expense" : "Income"}
        </button>
      ))}
    </div>
  );
}
