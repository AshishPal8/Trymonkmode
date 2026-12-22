import React from "react";
import { cn } from "@/lib/utils";
import { CustomSelect } from "@/components/ui/select";

/** The shell every dashboard card shares: icon, title, a small note on the right. */
export function TodayCard({
  icon,
  title,
  meta,
  action,
  art,
  children,
  className,
}: {
  icon: React.ReactNode;
  title: string;
  meta?: React.ReactNode;
  action?: React.ReactNode;
  /** Big picture on the right, behind the content. */
  art?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("relative overflow-hidden ios-card rounded-3xl p-4 sm:p-5 flex flex-col gap-3 min-w-0", className)}>
      {art && (
        <div aria-hidden className="pointer-events-none absolute -right-5 top-10 w-40 h-40 sm:w-44 sm:h-44">
          {art}
        </div>
      )}
      <header className="relative z-10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-7 h-7 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">{icon}</span>
          <h3 className="text-sm font-bold text-card-foreground truncate">{title}</h3>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {meta && <span className="text-[11px] font-semibold text-muted-foreground">{meta}</span>}
          {action}
        </div>
      </header>
      {art ? <div className="relative z-10 flex flex-col gap-3 flex-1">{children}</div> : children}
    </section>
  );
}

/** A tiny dropdown for a card's daily goal (e.g. "8 glasses"). */
export function GoalPicker({
  value,
  options,
  onChange,
  label,
}: {
  value: number;
  options: { value: number; label: string }[];
  onChange: (value: number) => void;
  label: string;
}) {
  const all = options.some((o) => o.value === value) ? options : [...options, { value, label: String(value) }];
  return (
    <div aria-label={label}>
      <CustomSelect
        className="h-7 w-auto gap-1 px-2 text-[11px] rounded-lg"
        value={String(value)}
        onChange={(v) => onChange(Number(v))}
        options={all.sort((a, b) => a.value - b.value).map((o) => ({ value: String(o.value), label: o.label }))}
      />
    </div>
  );
}

/** Thin progress bar. */
export function Bar({ value }: { value: number }) {
  return (
    <div className="h-2 rounded-full bg-muted overflow-hidden">
      <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

/** Round step button: "+ 250", "− 30m". */
export function StepButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-8 px-3 rounded-full border border-border bg-card/80 backdrop-blur-sm text-xs font-semibold text-card-foreground hover:border-primary/50 hover:text-primary active:scale-95 transition cursor-pointer"
    >
      {label}
    </button>
  );
}
