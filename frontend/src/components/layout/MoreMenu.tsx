"use client";

import React from "react";
import { MoreHorizontal } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";

export interface MoreMenuItem {
  label: string;
  icon?: React.ReactNode;
  onSelect: () => void;
  /** Red text, for delete-type actions. */
  danger?: boolean;
  hidden?: boolean;
}

/** A "⋯" button that holds the page's less-used actions . */
export function MoreMenu({ items, className, label = "More actions" }: { items: MoreMenuItem[]; className?: string; label?: string }) {
  const visible = items.filter((i) => !i.hidden);
  if (!visible.length) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "h-9 w-9 shrink-0 rounded-xl border border-border bg-card flex items-center justify-center text-muted-foreground hover:text-foreground cursor-pointer",
            className,
          )}
        >
          <MoreHorizontal className="w-4 h-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        {visible.map((item) => (
          <DropdownMenuItem
            key={item.label}
            onSelect={item.onSelect}
            className={cn("gap-2 text-sm cursor-pointer", item.danger && "text-rose-600 dark:text-rose-400")}
          >
            {item.icon}
            {item.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
