import React from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Same height and corners for every select, input and button in a toolbar. */
export const TOOLBAR_CONTROL = "h-9 rounded-xl text-xs";

/** Page name with one short line under it. The only place the page name shows. */
export function PageHeading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <div>
      <h1 className="text-2xl sm:text-[28px] font-bold tracking-tight text-foreground leading-tight">{title}</h1>
      {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
    </div>
  );
}

interface PageToolbarProps {
  /** Page name and subtitle, shown above the row. */
  title?: string;
  subtitle?: string;
  /** List picker, tabs or a short count. */
  left?: React.ReactNode;
  /** Search, ⋯ menu and the main button. */
  children?: React.ReactNode;
  className?: string;
}

/** The top of a page: its name, then one row of controls. */
export function PageToolbar({ title, subtitle, left, children, className }: PageToolbarProps) {
  const row = (
    <div className={cn("flex items-center gap-2", className)}>
      <div className="min-w-0 flex-1 flex items-center gap-2">{left}</div>
      {children && <div className="flex items-center gap-2 shrink-0">{children}</div>}
    </div>
  );
  if (!title) return row;
  return (
    <div className="space-y-3 sm:space-y-4">
      <PageHeading title={title} subtitle={subtitle} />
      {row}
    </div>
  );
}

interface ToolbarButtonProps {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  variant?: "default" | "outline";
}

/** Toolbar button: icon only on phones, icon + label from tablet up. */
export function ToolbarButton({ icon, label, onClick, variant = "default" }: ToolbarButtonProps) {
  return (
    <Button
      type="button"
      variant={variant}
      onClick={onClick}
      aria-label={label}
      className={cn(TOOLBAR_CONTROL, "w-9 px-0 sm:w-auto sm:px-4 gap-1.5 font-semibold cursor-pointer")}
    >
      {icon}
      <span className="hidden sm:inline">{label}</span>
    </Button>
  );
}
