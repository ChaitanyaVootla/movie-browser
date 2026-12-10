/**
 * Input for hero props, which must never block the page: the prop layer is
 * `pointer-events: none`, every listener is passive on `window`, nothing calls
 * preventDefault, and a click on a real control stays the control's
 * (`isInteractiveTarget`). Fingers are tracked with touch events (they also
 * scroll); a tap is a `click` shortly after a touchstart (a scroll gesture fires
 * no click).
 *
 * Read `window.scrollY` only in a scroll listener and cache it; reading it in
 * the frame loop forced a layout per frame on this page (soot-sprites, 11% -> 5%).
 */

/** A tracked pointer in the prop's space, with a smoothed velocity. */
export interface PointerSample {
  x: number;
  y: number;
  /** Smoothed velocity, px/s. */
  vx: number;
  vy: number;
  /** performance.now() of the last move. */
  movedAt: number;
}

/**
 * Moves a pointer sample to (x, y) at `now` (mutates and returns it; creates one
 * at rest when `p` is null). Velocity is smoothed half-way per move; after a pause
 * over 250 ms it takes the new reading outright. Moves under 4 ms apart keep the velocity.
 */
export function trackPointer(p: PointerSample | null, x: number, y: number, now: number): PointerSample {
  if (!p) return { x, y, vx: 0, vy: 0, movedAt: now };
  const dt = (now - p.movedAt) / 1000;
  if (dt > 0.004) {
    const k = dt > 0.25 ? 1 : 0.5;
    p.vx += ((x - p.x) / dt - p.vx) * k;
    p.vy += ((y - p.y) / dt - p.vy) * k;
  }
  p.x = x;
  p.y = y;
  p.movedAt = now;
  return p;
}

/** The pointer has not moved for `restMs`. */
export function pointerAtRest(p: PointerSample | null, now: number, restMs = 600): boolean {
  return !p || now - p.movedAt > restMs;
}

/** How long after a touchstart a click still counts as that finger's tap. */
export const TAP_WINDOW_MS = 700;

export function isTapClick(lastTouchAt: number, now: number): boolean {
  return now - lastTouchAt <= TAP_WINDOW_MS;
}

export type WindowHandlers = { [K in keyof WindowEventMap]?: (e: WindowEventMap[K]) => void };

/** Adds every handler to `window` as a passive listener (in key order); returns the remover. */
export function listenPassive(handlers: WindowHandlers): () => void {
  const added: [string, EventListener][] = [];
  for (const [type, fn] of Object.entries(handlers)) {
    if (!fn) continue;
    const listener = fn as EventListener;
    window.addEventListener(type, listener, { passive: true });
    added.push([type, listener]);
  }
  return () => {
    for (const [type, listener] of added) window.removeEventListener(type, listener);
  };
}

/**
 * Fade as the hero scrolls away: 1 up to `start` px, `floor` from `end` px, linear between.
 * Feed it the scrollY cached by your scroll listener, never a fresh read per frame.
 */
export function scrollFade(scrollY: number, start: number, end: number, floor = 0): number {
  if (scrollY <= start) return 1;
  if (scrollY >= end) return floor;
  return 1 - (1 - floor) * ((scrollY - start) / Math.max(1, end - start));
}
