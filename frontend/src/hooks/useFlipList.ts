import { useLayoutEffect, useRef } from "react";

/**
 * Slides list rows to their new place when the order changes.
 * Put the ref on the list and `data-flip={id}` on each row.
 */
export function useFlipList<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const tops = useRef(new Map<string, number>());

  useLayoutEffect(() => {
    const list = ref.current;
    if (!list) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const next = new Map<string, number>();
    for (const row of list.querySelectorAll<HTMLElement>("[data-flip]")) {
      const id = row.dataset.flip!;
      const top = row.offsetTop;
      const before = tops.current.get(id);
      next.set(id, top);
      if (calm || before === undefined || before === top) continue;
      // A short wait first, so the tick is seen before the row moves.
      row.animate([{ transform: `translateY(${before - top}px)` }, { transform: "none" }], {
        duration: 420,
        delay: 260,
        easing: "cubic-bezier(0.22, 1, 0.36, 1)",
        fill: "backwards",
      });
    }
    tops.current = next;
  });

  return ref;
}
