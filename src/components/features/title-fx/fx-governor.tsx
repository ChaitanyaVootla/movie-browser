"use client";

import { useEffect, useRef } from "react";

/**
 * Keeps the title effects from costing the page its smoothness.
 *
 * Watches real frame times while the hero is on screen. When frames keep
 * missing (a large share slower than 25ms, i.e. under 40fps, or repeated long
 * stalls) it steps the effects down one level at a time and never back up in
 * that page view, so it cannot oscillate:
 *   level 1: film layer off (SVG filters over the picture are the costliest)
 *   level 2: light layer off too
 *   level 3: air off too (hand-made skins stay: they are the title's signature)
 * The level is written to `data-fx-quality` on the title's <article>; the CSS
 * that hides each layer is emitted with the title's palette (TitleTheme).
 * Hidden canvases stop themselves: their IntersectionObserver reports them
 * as not intersecting once `display: none` applies.
 *
 * Starts at level 1 on low-memory devices (navigator.deviceMemory <= 4) and
 * with Save-Data on.
 */

const WINDOW_MS = 2000;
const SLOW_FRAME_MS = 25;
const STALL_MS = 100;
const SLOW_SHARE = 0.3;
const MAX_LEVEL = 3;

interface NavigatorHints extends Navigator {
  deviceMemory?: number;
  connection?: { saveData?: boolean };
}

export function FxGovernor() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const article = ref.current?.closest<HTMLElement>("[data-title-theme]");
    if (!article) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const nav = navigator as NavigatorHints;
    let level = (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) || nav.connection?.saveData ? 1 : 0;
    const apply = () => {
      if (level > 0) article.dataset.fxQuality = String(level);
    };
    apply();

    const hero = article.querySelector("section") ?? article;
    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
    });
    io.observe(hero);

    let raf = 0;
    let last = 0;
    let windowStart = 0;
    let frames = 0;
    let slow = 0;
    let stalls = 0;
    let badWindows = 0;
    // Ignore the first second: effects are still loading and baking sprites.
    const armedAt = performance.now() + 1500;

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      if (document.hidden || !visible || now < armedAt) {
        last = now;
        windowStart = now;
        frames = slow = stalls = 0;
        return;
      }
      const gap = now - last;
      last = now;
      if (gap > 1000) return; // a tab switch or a debugger pause, not jank
      frames++;
      if (gap > SLOW_FRAME_MS) slow++;
      if (gap > STALL_MS) stalls++;
      if (now - windowStart < WINDOW_MS) return;

      const bad = frames > 0 && (slow / frames > SLOW_SHARE || stalls >= 2);
      badWindows = bad ? badWindows + 1 : 0;
      if (badWindows >= 2 && level < MAX_LEVEL) {
        level++;
        badWindows = 0;
        apply();
      }
      windowStart = now;
      frames = slow = stalls = 0;
      if (level >= MAX_LEVEL) cancelAnimationFrame(raf);
    };
    raf = requestAnimationFrame((t) => {
      last = windowStart = t;
      raf = requestAnimationFrame(tick);
    });

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, []);

  return <span ref={ref} hidden />;
}
