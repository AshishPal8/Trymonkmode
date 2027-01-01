import { useEffect } from "react";

/**
 * Tracks the part of the screen the on-screen keyboard leaves free.
 * Sets on <html>: --vvh (visible height), --vvt (its top offset), and
 * data-keyboard="open" while typing, so full-screen modals fit above the
 * keyboard and the bottom tab bar gets out of the way.
 */
export function useMobileViewport() {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const root = document.documentElement;

    const update = () => {
      if (vv.scale > 1.01) return; // pinch-zoomed: leave the layout alone
      root.style.setProperty("--vvh", `${Math.round(vv.height)}px`);
      root.style.setProperty("--vvt", `${Math.round(vv.offsetTop)}px`);

      const el = document.activeElement as HTMLElement | null;
      const typing = !!el && (/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable);
      const touch = window.matchMedia("(pointer: coarse)").matches;
      const open = touch && typing && vv.height < window.screen.height * 0.72;
      if (open === (root.dataset.keyboard === "open")) return;
      if (open) {
        root.dataset.keyboard = "open";
        requestAnimationFrame(() => el?.scrollIntoView({ block: "nearest" }));
      } else {
        delete root.dataset.keyboard;
      }
    };

    update();
    vv.addEventListener("resize", update);
    vv.addEventListener("scroll", update);
    return () => {
      vv.removeEventListener("resize", update);
      vv.removeEventListener("scroll", update);
      root.style.removeProperty("--vvh");
      root.style.removeProperty("--vvt");
      delete root.dataset.keyboard;
    };
  }, []);
}
