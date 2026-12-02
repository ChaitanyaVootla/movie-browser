"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./year-hub.module.css";

/*
 * SPIKE: "Show all" on the hub. The whole list is server-rendered inside
 * `children`; the items past the medium cut carry a `data-rest` attribute and
 * are `display: none` while this is closed (year-hub.module.css), so they are
 * in the HTML for crawlers but their lazy images do not load. The button only
 * flips `data-open` on the box: no route change, no hash change, and the
 * reader is not moved.
 *
 * `children` is a server element handed to a client component, which
 * performance.md 15b warns about. Here that is the point: both the shown and
 * the collapsed items are wanted in the HTML.
 *
 * `data-open` is written straight on the DOM, not from React state: while a
 * collapse animates, the rest must stay rendered although the button already
 * says "collapsed".
 */

const DURATION_MS = 260;
const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Scroll anchoring would "help" by keeping some node below the list still,
 * which moves the page under the reader when the list grows. Off for the
 * length of the toggle. Returns the function that puts it back.
 */
function pauseScrollAnchoring(): () => void {
  const root = document.documentElement;
  const previous = root.style.overflowAnchor;
  root.style.overflowAnchor = "none";
  return () => {
    root.style.overflowAnchor = previous;
  };
}

export function Expandable({
  id,
  more,
  less,
  children,
  className,
}: {
  /** Id of the box the button controls. Unique on the page. */
  id: string;
  /** Button text while collapsed, e.g. "Show all 25 films". */
  more: string;
  /** Button text while expanded, e.g. "Show fewer". */
  less: string;
  /** The server-rendered list, rest items marked with `data-rest`. */
  children: ReactNode;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  /** Finishes the toggle in flight (ends its animation, restores scroll anchoring). */
  const settleRef = useRef<(() => void) | null>(null);

  useEffect(() => () => settleRef.current?.(), []);

  const toggle = () => {
    const box = boxRef.current;
    const button = buttonRef.current;
    if (!box || !button) return;
    settleRef.current?.();

    const next = !open;
    const reduced = prefersReducedMotion();
    const resumeAnchoring = pauseScrollAnchoring();

    const from = box.offsetHeight;
    box.dataset.open = String(next);
    const to = box.offsetHeight;
    setOpen(next);

    let animation: Animation | null = null;
    let timer = 0;
    const settle = () => {
      if (settleRef.current !== settle) return;
      settleRef.current = null;
      window.clearTimeout(timer);
      animation?.cancel();
      box.style.overflow = "";
      box.dataset.open = String(next);
      resumeAnchoring();
    };
    settleRef.current = settle;

    if (!next) {
      // Collapsed, the button has moved up with the end of the list. If that
      // took it off screen, bring the section's heading to the top instead of
      // leaving the reader in whatever now sits under their thumb.
      const rect = button.getBoundingClientRect();
      // Under the floating dock (lens-dock.tsx) counts as off screen too.
      const dock = document.querySelector("[data-year-dock]");
      const ceiling = dock ? dock.getBoundingClientRect().bottom : 0;
      const offScreen = rect.top < ceiling || rect.top > window.innerHeight;
      if (offScreen) {
        const section = box.closest("section[data-lens]") ?? box;
        section.scrollIntoView({ behavior: reduced ? "instant" : "smooth", block: "start" });
        timer = window.setTimeout(settle, 100);
        return;
      }
    }

    if (reduced || from === to || typeof box.animate !== "function") {
      // One frame, so the layout change lands before anchoring is back on.
      timer = window.setTimeout(settle, 100);
      return;
    }

    // Collapsing: keep the rest rendered until the box has closed over it.
    if (!next) box.dataset.open = "true";
    box.style.overflow = "clip";
    animation = box.animate([{ height: `${from}px` }, { height: `${to}px` }], {
      duration: DURATION_MS,
      easing: EASING,
    });
    animation.onfinish = settle;
    // Backstop: a hidden tab can hold an animation's finish event back.
    timer = window.setTimeout(settle, DURATION_MS + 400);
  };

  return (
    <div className={cn(styles.expandable, className)}>
      <div ref={boxRef} id={id} className={styles.expandBox} data-open="false">
        {children}
      </div>
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={toggle}
        className={cn(
          styles.pillAction,
          "rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
        )}
      >
        {open ? less : more}
        <span className={styles.pillChevron} data-open={open} aria-hidden="true" />
      </button>
    </div>
  );
}
