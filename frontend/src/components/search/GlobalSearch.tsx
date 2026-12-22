"use client";

import { useEffect } from "react";
import { SearchPalette } from "./SearchPalette";
import { useSearchStore } from "./searchStore";

/** Mounted once in the app shell: the search dialog plus its ⌘K / Ctrl+K shortcut. */
export function GlobalSearch() {
  const { open, setOpen } = useSearchStore();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen(!useSearchStore.getState().open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setOpen]);

  return <SearchPalette open={open} onOpenChange={setOpen} />;
}
