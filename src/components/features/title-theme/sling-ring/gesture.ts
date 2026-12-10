/**
 * The circling gesture, pure: the pointer's recent path, and whether it has
 * gone round TWICE in one direction (about 720 degrees; once round opened a
 * portal too easily, by accident). Counted by the turning of the path's heading (a
 * straight approach adds nothing, a zigzag cancels out), so it does not
 * matter where the circle starts or how the pointer came to it. The loop the
 * heading swept gives the circle's centre and radius; it must be round enough.
 */

export interface PathSample {
  x: number;
  y: number;
  /** Seconds. */
  t: number;
}

export interface Circling {
  x: number;
  y: number;
  r: number;
  /** +1 = clockwise on screen (y down), -1 = counter-clockwise. */
  spin: 1 | -1;
}

export interface GestureOptions {
  /** How far back the path is kept, s [5]. */
  window?: number;
  /** A pause longer than this starts a new path, s [0.25]. */
  gap?: number;
  /** Full turns needed [2]. */
  turns?: number;
  /** The loop's mean radius must be within [minR, maxR] px. */
  minR: number;
  maxR: number;
  /** Largest spread of the distances to the centre, a share of the mean [0.42]. */
  roundness?: number;
}

/** Shortest steps (px) counted when following the heading. */
const MIN_STEP = 4;
/** Full turns the gesture needs. */
export const GESTURE_TURNS = 2;
/** How far back the path is kept, s (two slow circles take about 4 s). */
export const GESTURE_WINDOW_S = 5;
/** Turning back this far (rad) against the circling ends the count there. */
const REVERSAL = Math.PI * 0.6;

function wrap(a: number): number {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a < -Math.PI) a += 2 * Math.PI;
  return a;
}

/** Drops samples outside the window or before a pause; keeps at most 400. */
export function prunePath(path: PathSample[], now: number, window = GESTURE_WINDOW_S, gap = 0.25): void {
  let cut = 0;
  for (let i = 0; i < path.length; i++) {
    if (now - path[i].t > window) cut = i + 1;
    else if (i > 0 && path[i].t - path[i - 1].t > gap) cut = i;
  }
  if (path.length - cut > 400) cut = path.length - 400;
  if (cut > 0) path.splice(0, cut);
}

/**
 * The signed heading turned by the path's newest part, walking back from the
 * newest sample until |turn| reaches `stopAt` rad, or until the path turned
 * back against its circling by more than REVERSAL (a reversal restarts the
 * count). Returns the turn and the index of the oldest sample used.
 */
export function headingTurn(path: readonly PathSample[], stopAt = Infinity): { turn: number; from: number } {
  let turn = 0;
  let best = 0;
  let bestFrom = path.length - 1;
  let from = path.length - 1;
  let j = path.length - 1;
  let lastHeading: number | null = null;
  for (let i = path.length - 2; i >= 0; i--) {
    const dx = path[j].x - path[i].x;
    const dy = path[j].y - path[i].y;
    if (dx * dx + dy * dy < MIN_STEP * MIN_STEP) continue;
    const h = Math.atan2(dy, dx);
    if (lastHeading !== null) turn += wrap(lastHeading - h);
    lastHeading = h;
    j = i;
    from = i;
    if (Math.abs(turn) > Math.abs(best)) {
      best = turn;
      bestFrom = i;
    } else if (Math.abs(turn) < Math.abs(best) - REVERSAL || Math.sign(turn) !== Math.sign(best)) {
      if (Math.abs(best) > REVERSAL) return { turn: best, from: bestFrom };
    }
    if (Math.abs(turn) >= stopAt) break;
  }
  return { turn, from };
}

/** How far the gesture has built up, 0..1 of the turns it needs (the spark trail grows with it). */
export function curl(path: readonly PathSample[], turns = GESTURE_TURNS): number {
  return Math.min(1, Math.abs(headingTurn(path).turn) / (Math.PI * 2 * turns));
}

/** The path has gone about once round, roundly and at a fitting size: the circle it drew. Else null. */
export function detectCircling(path: readonly PathSample[], opts: GestureOptions): Circling | null {
  if (path.length < 8) return null;
  const need = Math.PI * 2 * (opts.turns ?? GESTURE_TURNS);
  const { turn, from } = headingTurn(path, need);
  if (Math.abs(turn) < need) return null;
  const loop = path.slice(from);
  let cx = 0;
  let cy = 0;
  for (const s of loop) {
    cx += s.x;
    cy += s.y;
  }
  cx /= loop.length;
  cy /= loop.length;
  const d = loop.map((s) => Math.hypot(s.x - cx, s.y - cy));
  const mean = d.reduce((a, b) => a + b, 0) / d.length;
  const spread = Math.sqrt(d.reduce((a, b) => a + (b - mean) ** 2, 0) / d.length);
  if (mean < opts.minR || mean > opts.maxR) return null;
  if (spread / Math.max(1, mean) > (opts.roundness ?? 0.42)) return null;
  // Heading turning positive with y down = clockwise on screen.
  return { x: cx, y: cy, r: mean, spin: turn > 0 ? 1 : -1 };
}
