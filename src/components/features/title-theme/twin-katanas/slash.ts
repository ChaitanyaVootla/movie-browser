/** One stroke of a sword: out of the scabbard on his back, along the visitor's line, and away. Pure. */
import type { Point } from "../kit";

export const STEPS = 72;
export const BLADE_FLOATS = 8;

export interface Slash {
  /** 0 = the sword over his left hand (left in the picture), 1 = the other one. */
  sword: 0 | 1;
  /** The path as a strip: x, y, side x, side y | length so far, -1 or 1, width, how much he hides it. */
  strip: Float32Array;
  /** Length of the way to the cut and of the whole way. */
  to: number;
  total: number;
  /** Seconds of real time since it was drawn. */
  t: number;
  long: number;
  seed: number;
  at: Point;
  dir: Point;
  /** The strip is not on the graphics card yet. */
  fresh: boolean;
}

/** Real seconds: the draw to the cut, the hang of the moment, the way out. */
export const DRAW = 0.075;
const HOLD = 0.4;
const AWAY = 0.3;
export const STROKE = DRAW + HOLD + AWAY;
/** Then the grip drops back into its scabbard. */
export const SHEATHE = 0.42;

const bezier = (a: number, b: number, c: number, d: number, t: number) => {
  const k = 1 - t;
  return a * k * k * k + 3 * b * k * k * t + 3 * c * k * t * t + d * t * t * t;
};

/** `out` = the way the sword leaves the scabbard; `beyond` = how far the line runs on after the cut. */
export function newSlash(sword: 0 | 1, from: Point, out: Point, at: Point, line: Point, long: number, beyond: number, seed: number, onHim = false): Slash {
  // Along the line, but the way that does not turn back on him.
  const sign = line.x * (at.x - from.x) + line.y * (at.y - from.y) < 0 ? -1 : 1;
  const dir = { x: line.x * sign, y: line.y * sign };
  // Steel does not bend: it swings round first and comes to the cut on a straight way as long as itself.
  const straight = long * 0.6;
  const mid = { x: at.x - dir.x * straight, y: at.y - dir.y * straight };
  const far = Math.hypot(mid.x - from.x, mid.y - from.y);
  // Wide enough to turn in, however near the cut is.
  const [w1, w2] = [Math.max(far * 0.45, long * 0.42), Math.max(far * 0.26, long * 0.42)];
  const p1 = { x: from.x + out.x * w1, y: from.y + out.y * w1 };
  const p2 = { x: mid.x - dir.x * w2, y: mid.y - dir.y * w2 };
  const pts: Point[] = [];
  const swing = Math.round(STEPS * 0.55);
  const bend = swing + Math.round(STEPS * 0.15);
  for (let i = 0; i <= swing; i++) pts.push({ x: bezier(from.x, p1.x, p2.x, mid.x, i / swing), y: bezier(from.y, p1.y, p2.y, mid.y, i / swing) });
  for (let i = 1; i < STEPS - swing; i++) {
    const d = i <= bend - swing ? (straight * i) / (bend - swing) : straight + (beyond * (i - bend + swing)) / (STEPS - bend - 1);
    pts.push({ x: mid.x + dir.x * d, y: mid.y + dir.y * d });
  }
  const strip = new Float32Array(STEPS * 2 * BLADE_FLOATS);
  let run = 0;
  let to = 0;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    if (i) run += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
    if (i === bend) to = run;
    // It comes out of the picture's depth, so it grows on its way.
    const k = Math.min(1, i / bend);
    const width = 0.42 + 0.58 * k * k * (3 - 2 * k) + (i > bend ? (0.16 * (i - bend)) / (STEPS - bend) : 0);
    // It is swung behind his back, unless the cut itself is in front of him.
    const hid = onHim ? 1 - Math.min(1, Math.max(0, (i / bend - 0.55) / 0.3)) : 1;
    for (const side of [-1, 1]) strip.set([p.x, p.y, -(b.y - a.y) / l, (b.x - a.x) / l, run, side, width, hid], (i * 2 + (side > 0 ? 1 : 0)) * BLADE_FLOATS);
  });
  return { sword, strip, to, total: run, t: 0, long, seed, at, dir, fresh: true };
}

/** Where the point of the blade is, how fast it looks (0..1) and how much of it is left. */
export function bladeNow(s: Slash): { tip: number; fast: number; gain: number } | null {
  if (s.t > STROKE) return null;
  const past = s.long * 0.42;
  if (s.t < DRAW) {
    const k = s.t / DRAW;
    return { tip: (s.to + past) * k, fast: 1, gain: 1 };
  }
  if (s.t < DRAW + HOLD) {
    const k = (s.t - DRAW) / HOLD;
    return { tip: s.to + past + s.long * 0.2 * k, fast: Math.max(0.06, 1 - k * 7), gain: 1 };
  }
  const k = (s.t - DRAW - HOLD) / AWAY;
  return { tip: s.to + past + s.long * (0.2 + 3.4 * k * k * (0.6 + 0.4 * k)), fast: Math.min(1, 0.06 + k * 3), gain: 1 - Math.max(0, k - 0.6) / 0.4 };
}

/** The grip on his back: how far it is pulled out (picture px) and whether it is gone. */
export function gripNow(t: number, length: number): { slide: number; gone: number } {
  if (t < 0) return { slide: 0, gone: 0 };
  if (t < DRAW * 0.8) return { slide: length * 1.25 * (t / (DRAW * 0.8)) ** 1.6, gone: 0 };
  if (t < STROKE) return { slide: length * 1.25, gone: 1 };
  const k = (t - STROKE) / SHEATHE;
  if (k >= 1) return { slide: 0, gone: 0 };
  // Down into the scabbard, a knock, a small rebound.
  const drop = k < 0.42 ? 1 - (k / 0.42) ** 2 : 0.1 * Math.abs(Math.sin(((k - 0.42) / 0.58) * Math.PI * 2)) * (1 - k) * 1.4;
  return { slide: length * 0.62 * drop, gone: 0 };
}

/** How fast the scene's time runs, real seconds after the last cut. */
export function timeScale(since: number): number {
  if (since < 0) return 1;
  // A breath at full speed first, so the pieces and the sparks are already apart when it slows.
  if (since < 0.035) return 0.7;
  if (since < 0.4) return 0.13;
  const k = Math.min(1, (since - 0.4) / 0.5);
  return 0.13 + 0.87 * k * k * (3 - 2 * k);
}
