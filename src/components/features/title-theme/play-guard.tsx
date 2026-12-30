"use client";

import { useEffect, useRef } from "react";
import styles from "./play-guard.module.css";

/** Text the visitor may want to copy: the pointer went down on an element with words of its own (the tagline), not on empty hero. */
export function startsOnText(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return [...target.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && !!n.textContent?.trim());
}

/**
 * A hero with a prop is dragged across a lot. Without this a drag that starts beside the prop
 * marks the logo and the tagline blue like selected text, or picks the logo up as a ghost image.
 * Text that is dragged on purpose can still be selected.
 */
export function PlayGuard() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const section = ref.current?.closest("section");
    if (!section) return;
    let onText = false;
    const down = (e: PointerEvent) => {
      onText = startsOnText(e.target);
    };
    const hold = (e: Event) => {
      if (!onText) e.preventDefault();
    };
    const holdImage = (e: Event) => {
      if (e.target instanceof HTMLImageElement && !e.target.closest("a")) e.preventDefault();
    };
    section.addEventListener("pointerdown", down, { passive: true });
    section.addEventListener("selectstart", hold);
    section.addEventListener("dragstart", holdImage);
    return () => {
      section.removeEventListener("pointerdown", down);
      section.removeEventListener("selectstart", hold);
      section.removeEventListener("dragstart", holdImage);
    };
  }, []);
  return <span ref={ref} hidden className={styles.guard} />;
}
