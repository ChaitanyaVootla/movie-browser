/**
 * The hand: seeded randomness, the wobble of a line drawn by a person, and the
 * uneven speed of a crayon (fast on the straights, slow round the corners, a
 * short lift between strokes). Pure functions, unit-tested.
 */

export type Pt = readonly [number, number];
export type Rng = () => number;

/** mulberry32: small, fast, seeded. */
export function createRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function between(rng: Rng, lo: number, hi: number): number {
  return lo + (hi - lo) * rng();
}

/** A hash of a few integers into [0, 1): stateless noise knots. */
function hash(a: number, b: number, c: number): number {
  let h = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 0x632be5ab, 0xc2b2ae35) ^ Math.imul(c + 0x27d4eb2f, 0x165667b1);
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth 1D value noise in [-1, 1] along s, knots every `period`, for channel `ch` of seed `seed`. */
export function noise1(seed: number, ch: number, s: number, period: number): number {
  const u = s / period;
  const i = Math.floor(u);
  const f = u - i;
  const k = f * f * (3 - 2 * f);
  const a = hash(seed, ch, i) * 2 - 1;
  const b = hash(seed, ch, i + 1) * 2 - 1;
  return a + (b - a) * k;
}

/** Catmull-Rom through the control points, resampled about every `step` px. */
export function densify(ctrl: readonly Pt[], step = 3): Pt[] {
  if (ctrl.length < 2) return ctrl.slice();
  const out: Pt[] = [];
  for (let i = 0; i < ctrl.length - 1; i++) {
    const p0 = ctrl[Math.max(0, i - 1)];
    const p1 = ctrl[i];
    const p2 = ctrl[i + 1];
    const p3 = ctrl[Math.min(ctrl.length - 1, i + 2)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]);
    const n = Math.max(1, Math.ceil(len / step));
    for (let j = 0; j < n; j++) {
      const t = j / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const c = (a: number, b: number, d: number, e: number) =>
        0.5 * (2 * b + (-a + d) * t + (2 * a - 5 * b + 4 * d - e) * t2 + (-a + 3 * b - 3 * d + e) * t3);
      out.push([c(p0[0], p1[0], p2[0], p3[0]), c(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(ctrl[ctrl.length - 1]);
  return out;
}

/** Arc length at each point. */
export function arcLengths(pts: readonly Pt[]): number[] {
  const s = [0];
  for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  return s;
}

/**
 * Moves each point sideways by smooth noise along the line: `slow` px of drift
 * (a hand never holds a line) and `fast` px of tremble. Deterministic per seed.
 */
export function wobble(pts: readonly Pt[], seed: number, slow: number, fast: number): Pt[] {
  if (pts.length < 2) return pts.slice();
  const s = arcLengths(pts);
  const out: Pt[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)];
    const b = pts[Math.min(pts.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const d = slow * noise1(seed, 1, s[i], 46) + fast * noise1(seed, 2, s[i], 9);
    const along = 0.4 * fast * noise1(seed, 3, s[i], 11);
    out.push([pts[i][0] + nx * d + (dx / len) * along, pts[i][1] + ny * d + (dy / len) * along]);
  }
  return out;
}

/** The time (ms, from the doodle's start) at which the pen reaches each point of each stroke. */
export interface PenTiming {
  /** times[k][i]: when stroke k reaches its point i. */
  times: number[][];
  total: number;
}

/**
 * A hand's timing for these strokes. Speed falls with the turn of the line
 * (slow round corners, fast on straights), the pen eases in at each stroke's
 * start, and lifts for a short beat between strokes. Scaled so the whole doodle
 * takes `totalMs`.
 */
export function penTiming(strokes: readonly (readonly Pt[])[], totalMs: number, rng: Rng): PenTiming {
  const raw: number[][] = [];
  let t = 0;
  strokes.forEach((pts, k) => {
    if (k > 0) t += between(rng, 55, 140); // pen up, move, pen down
    const times = [t];
    const s = arcLengths(pts);
    const len = s[s.length - 1] || 1;
    for (let i = 1; i < pts.length; i++) {
      const seg = s[i] - s[i - 1];
      let turn = 0;
      if (i >= 2) {
        const ax = pts[i - 1][0] - pts[i - 2][0];
        const ay = pts[i - 1][1] - pts[i - 2][1];
        const bx = pts[i][0] - pts[i - 1][0];
        const by = pts[i][1] - pts[i - 1][1];
        turn = Math.abs(Math.atan2(ax * by - ay * bx, ax * bx + ay * by));
      }
      const curvature = turn / Math.max(0.5, seg); // rad per px
      let v = 0.18 + 0.82 * Math.exp(-curvature * 9); // relative speed
      const ramp = Math.min(1, s[i] / Math.min(30, len * 0.25)); // the pen eases in
      v *= 0.35 + 0.65 * ramp;
      t += seg / v;
      times.push(t);
    }
    raw.push(times);
  });
  const k = t > 0 ? totalMs / t : 0;
  return { times: raw.map((a) => a.map((x) => x * k)), total: totalMs };
}

/** How long a doodle of this much line takes a hand to draw (0.6..1.2 s, the brief). */
export function drawDuration(totalLength: number): number {
  return Math.min(1200, Math.max(600, 380 + totalLength * 0.9));
}

/** The points of a stroke drawn so far at time t (with the last one interpolated); null before it starts. */
export function partialStroke(pts: readonly Pt[], times: readonly number[], t: number): Pt[] | null {
  if (t <= times[0]) return null;
  if (t >= times[times.length - 1]) return pts.slice();
  let lo = 0;
  let hi = times.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (times[mid] <= t) lo = mid;
    else hi = mid;
  }
  const f = (t - times[lo]) / Math.max(1e-6, times[hi] - times[lo]);
  const out = pts.slice(0, lo + 1);
  out.push([pts[lo][0] + (pts[hi][0] - pts[lo][0]) * f, pts[lo][1] + (pts[hi][1] - pts[lo][1]) * f]);
  return out;
}
