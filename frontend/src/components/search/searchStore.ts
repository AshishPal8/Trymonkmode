import { create } from "zustand";

/** Open/closed state of the ⌘K search, shared by the sidebar and the phone bar. */
export const useSearchStore = create<{ open: boolean; setOpen: (open: boolean) => void }>((set) => ({
  open: false,
  setOpen: (open) => set({ open }),
}));
