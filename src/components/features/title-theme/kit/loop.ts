/**
 * The frame loop every hero prop needs, with the page's rules built in:
 *
 * - runs only while the hero is on screen (IntersectionObserver on `section`)
 *   and the tab is visible;
 * - follows the frame-time governor (`data-fx-quality` on the title's <article>
 *   or <html>): 60 fps below level 2, `cheapFps` (30) at level 2, stopped at 3;
 * - never runs under reduced motion (the prop draws its composed still itself);
 * - sleeps when the prop says it is at rest (`frame` returns false) and wakes on
 *   a timer (`sleepFor`) or on input (`start`).
 *
 * The prop owns its state and drawing; the loop only decides WHEN a frame runs.
 * `frame(now, dt)` gets rAF time and a clamped step (<= 50 ms, 1/60 s on the
 * first frame after a start) and returns true to keep running.
 */

import { readFxQuality } from "./hero-dom";

export interface LoopStats {
  frames: number;
  workMs: number;
}

export interface PropLoopOptions {
  /** Observed for visibility (the hero <section>). */
  section: Element;
  /** The title's <article> (carries `data-fx-quality`); null = read <html> only. */
  article: HTMLElement | null;
  reducedMotion: boolean;
  /** One frame. Return true to be called again next frame; false to stop (after `sleepFor`, or to wait for input). */
  frame: (now: number, dt: number) => boolean;
  /** Extra precondition (e.g. the scene is measured). A tick with it false stops the loop. */
  ready?: () => boolean;
  /** The governor changed level (called before the loop stops at 3 or restarts below). Repaint at 1x from level 2 here. */
  onLevel?: (level: number, previous: number) => void;
  /** Frame rate below governor level 2 [60] and at level 2 [30]. */
  fps?: number;
  cheapFps?: number;
  /** Shortest sleep in ms [50]. */
  minSleepMs?: number;
  /** Development counters (`window.__<prop>.frames / workMs`): incremented per frame that ran. */
  stats?: LoopStats | null;
}

export interface PropLoop {
  /** Queue a frame (no-op while one is queued, off screen, hidden, at level 3 or under reduced motion). Cancels a pending sleep. */
  start(): void;
  stop(): void;
  /** Wake in `ms` (at least `minSleepMs`): runs `then` first; `then` returning false skips the start. */
  sleepFor(ms: number, then?: () => boolean | void): void;
  /** Drop a pending wake (input took over). */
  cancelSleep(): void;
  /** Whether frames may run now (not disposed, visible, tab shown, level < 3, motion allowed). */
  running(): boolean;
  /** The governor's current level. */
  level(): number;
  /** A frame is queued. */
  queued(): boolean;
  /** A wake timer is pending. */
  sleeping(): boolean;
  dispose(): void;
}

/** The frame budget in ms for a governor level. */
export function frameBudgetMs(level: number, fps = 60, cheapFps = 30): number {
  return 1000 / (level >= 2 ? cheapFps : fps);
}

/**
 * Slack on the budget, the same as the weather engine's (`title-fx/particles/engine.ts`).
 * It covers jitter and picks the refresh nearest to the budget: a 144 Hz screen draws every
 * 2nd refresh (72 fps) and a 75 Hz one every refresh. With 1.5 ms they fell to 48 and 37.5.
 */
const SLACK_MS = 3.5;

/** A rAF timestamp is early for the budget. */
export function tooSoon(now: number, last: number, budgetMs: number): boolean {
  return last !== 0 && now - last < budgetMs - SLACK_MS;
}

/** The simulation step in seconds: clamped to 50 ms, 1/60 s on the first frame. */
export function stepSeconds(now: number, last: number): number {
  return last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
}

export function createPropLoop(opts: PropLoopOptions): PropLoop {
  const { section, article, reducedMotion, frame: runFrame, ready, onLevel, stats } = opts;
  const fps = opts.fps ?? 60;
  const cheapFps = opts.cheapFps ?? 30;
  const minSleep = opts.minSleepMs ?? 50;
  let level = readFxQuality(article);
  let visible = true;
  let disposed = false;
  let raf = 0;
  let wake = 0;
  let last = 0;

  const running = () => !disposed && visible && !document.hidden && level < 3 && !reducedMotion;

  function start(): void {
    if (raf || !running()) return;
    window.clearTimeout(wake);
    wake = 0;
    last = 0;
    raf = window.requestAnimationFrame(tick);
  }

  function stop(): void {
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
  }

  function sleepFor(ms: number, then?: () => boolean | void): void {
    window.clearTimeout(wake);
    wake = window.setTimeout(() => {
      wake = 0;
      if (disposed) return;
      if (then?.() === false) return;
      start();
    }, Math.max(minSleep, ms));
  }

  function tick(now: number): void {
    raf = 0;
    if (!running() || (ready && !ready())) return;
    if (tooSoon(now, last, frameBudgetMs(level, fps, cheapFps))) {
      raf = window.requestAnimationFrame(tick);
      return;
    }
    const t0 = stats ? performance.now() : 0;
    const dt = stepSeconds(now, last);
    last = now;
    const more = runFrame(now, dt);
    if (stats) {
      stats.frames++;
      stats.workMs += performance.now() - t0;
    }
    if (more && !raf) raf = window.requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver((entries) => {
    visible = entries.some((e) => e.isIntersecting);
    if (visible) start();
    else stop();
  });
  io.observe(section);

  const governor = new MutationObserver(() => {
    const next = readFxQuality(article);
    if (next === level) return;
    const previous = level;
    level = next;
    onLevel?.(next, previous);
    if (level >= 3) stop();
    else start();
  });
  if (article) governor.observe(article, { attributes: true, attributeFilter: ["data-fx-quality"] });
  governor.observe(document.documentElement, { attributes: true, attributeFilter: ["data-fx-quality"] });

  function onVisibility(): void {
    if (document.hidden) stop();
    else start();
  }
  document.addEventListener("visibilitychange", onVisibility);

  return {
    start,
    stop,
    sleepFor,
    cancelSleep: () => {
      window.clearTimeout(wake);
      wake = 0;
    },
    running,
    level: () => level,
    queued: () => raf !== 0,
    sleeping: () => wake !== 0,
    dispose: () => {
      disposed = true;
      stop();
      window.clearTimeout(wake);
      io.disconnect();
      governor.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    },
  };
}
