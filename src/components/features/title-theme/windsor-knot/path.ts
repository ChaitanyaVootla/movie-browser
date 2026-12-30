/** The way a tie takes while it is tied (pure): tail, up like a collar, round the title, over, behind, over, up, through the front and down. Css px, z towards us. */
import { clamp, smoothstep, type Rect } from "../kit/geometry";
import type { Vec3 } from "../kit/mesh/mesh";

export interface Seat {
  /** Middle of the knot, and what a unit is: 1 = a blade 140 px wide. */
  x: number;
  y: number;
  k: number;
  /** The blade ends here, css px below the knot. */
  drop: number;
  /** The loop: round this box. */
  round: Rect;
  /** Between these the middle of the blade may hang; the first only from `words` down. */
  lane: readonly [number, number];
  words: number;
  /** Little room: only a collar's loop above the knot, and the blade hangs behind the letters. */
  short?: boolean;
}

/** One place on the way: where, the direction across the band, how wide it still is there, how much it is wound as a cone. */
interface Knob {
  p: Vec3;
  s: Vec3;
  w: number;
  cone: number;
}

export interface Place {
  p: [number, number, number];
  s: [number, number, number];
  w: number;
  cone: number;
}

/** How far the knot is made: 0 both ends hang, 1 laid over, 2 behind, 3 over again, 4 thrown up, 5 through, 6 tight. */
export const TIED = 6;

export interface Pose {
  made: number;
  /** 0 tight .. 1 open wraps, from the hand. */
  loose: number;
  /** The loop is drawn closer. */
  tight: number;
  sway: readonly [number, number];
  /** Silk lifted out of the knot over its upper edge, 0..1. */
  lift: number;
  /** The blade hangs that much longer, css px. */
  slide: number;
}

const LOOP = 12;
const NUMBERS = 8;
const FINE = 9;
/** Knobs that matter: the bend at the title's left end, the first wrap begins, the front, behind it, up, over the upper edge, out below. */
export const KNOB = { tail: 5, bend: 13, wrap: 17, over1: 21, back: 24, behind: 29, top: 34, out: 38 } as const;
const COUNT = 43;

export interface Way {
  /** Eight numbers a point: place, across, width, cone. */
  rows: Float32Array;
  /** Length from the end of the tail. */
  long: Float32Array;
  n: number;
}

const ease = (t: number) => t * t * (3 - 2 * t);
/** 0..1 inside a step. */
const part = (made: number, step: number) => ease(clamp(made - step, 0, 1));
export const openness = (o: Pose) => Math.max(o.loose, o.lift, 1 - part(o.made, 5), 0);

/** The knobs of the whole way. */
export function knobs(seat: Seat, o: Pose, hang = 0): Knob[] {
  const { k, round: r } = seat;
  const loose = openness(o);
  const drop = seat.drop + o.slide;
  // Not begun yet, the narrow end hangs beside the blade.
  const apart = 48 * k * (1 - smoothstep(0, 1.2, o.made));
  const [kx, ky] = [seat.x + o.sway[0], seat.y + o.sway[1] + loose * 20 * k];
  const wide = 1 + 0.3 * loose;
  const deep = 1 + 0.55 * loose;
  const at = (x: number, y: number, z: number, s: Vec3, w = 1, cone = 0): Knob => ({ p: [kx + x * k * wide, ky + y * k * (1 + 0.42 * loose), Math.max(3, 34 + z * deep) * k], s, w, cone: cone * (1 - 0.6 * loose) });
  const free = (x: number, y: number, z: number, s: Vec3, w = 1): Knob => ({ p: [x, y, z * k], s, w, cone: 0 });
  // Flat on the stone; where it turns it stands on its edge.
  const flat = (x: number, y: number, s: Vec3, up = 5): Knob => free(x, y, up + 25 * Math.abs(s[2]), s);
  const [L, R, T, B] = [r.left, r.left + r.width, r.top, r.top + r.height];
  const [cy, high] = [(T + B) / 2, B - T];
  const in_ = o.tight * 14 * k;
  const loop: Knob[] = seat.short
    ? Array.from({ length: LOOP }, (_, i) => {
        const a = ((52 - i * 25.7) * Math.PI) / 180;
        const [c, d] = [Math.cos(a), Math.sin(a)];
        return i === LOOP - 1 ? at(-65, -80, -10, [0.92, -0.24, 0.3]) : free(kx + (80 + 12 * loose) * k * c, ky + (-168 - 40 * loose + 82 * d) * k + in_ * 0.6, 34 - 16 * d, [-0.72 * c, -0.72 * d, 0.69]);
      })
    : [
        free(kx + 68 * k, ky - 112 * k, 30, [-0.88, -0.2, 0.42]),
        free(kx + 40 * k, ky - 146 * k + in_ * 0.4, 40, [-0.4, 0.66, 0.64]),
        free(kx - 30 * k, ky - 146 * k + in_ * 0.7, 32, [0.1, 0.86, 0.5]),
        flat(R - 0.03 * r.width, T - 17 * k + in_, [0.12, 0.98, 0.14], 8),
        flat(R - 0.34 * r.width, T - 6 * k + in_, [0.04, 0.99, 0.05]),
        flat(L + 0.32 * r.width, T - 6 * k + in_, [-0.02, 0.99, 0.05]),
        // Round the left end it turns over: from here on its other side is seen.
        flat(L + 0.07 * r.width, T + 0.12 * high + in_ * 0.6, [0.46, 0.62, 0.62]),
        flat(L + 0.004 * r.width + in_, T + 0.5 * high, [0.16, -0.04, 0.99]),
        flat(L + 0.06 * r.width, T + 0.87 * high - in_ * 0.6, [-0.42, 0.66, 0.6]),
        flat(L + 0.34 * r.width, B - in_, [0, 0.99, 0.06]),
        flat(R - 0.12 * r.width, cy + 0.36 * high - in_ * 0.6, [-0.24, 0.95, 0.12]),
        // And back again beside the last letter.
        at(-112, -14, -14, [-0.5, -0.42, 0.75], 0.92),
      ];
  // Thrown up: how far it still hangs down behind, and how high it stands above the upper edge.
  const [down, up] = [hang * (1 - part(o.made, 3)), (o.made < 5 ? 196 * smoothstep(3.1, 4, o.made) * (1 - part(o.made, 4)) : 0) + 74 * o.lift];
  const turned = smoothstep(0, 60 * k, down);
  const high_ = smoothstep(0, 90, up);
  const mix = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const fold = (x: number, y: number, z: number, rest: Vec3): Knob => {
    const n = at(x + (14 - x) * turned, -20, z, mix(rest, [-1, 0, 0.05], turned), 0.5 + 0.5 * turned, 0.05);
    // Hanging it lies flat before the wall, one half behind the other.
    return { ...n, p: [n.p[0], n.p[1] + y, (Math.max(3, 34 + (z - 22) * deep) * (1 - turned) + (28 + z) * turned) * k] };
  };
  return [
    // The narrow end hangs behind the blade.
    free(kx + 10 * k + apart, ky + drop * 0.62, 12 + 14 * loose, [-1, 0, 0]),
    free(kx + 9 * k + apart, ky + drop * 0.34, 12 + 14 * loose, [-1, 0, 0]),
    at(5 + (apart / k) * 0.6, 60, -22 + 17 * loose, [-1, 0, 0], 0.9),
    at(6, 8, -24 + 17 * loose, [-1, 0, 0], 0.7),
    at(24, -34, -16, [-0.86, -0.5, 0.1], 0.72),
    // Round the title: up like a collar, over it, down at its left end, and back behind the letters.
    at(50, -76, -8, [-0.82, -0.5, 0.28], 0.95),
    ...loop,
    // First wrap, over the narrow end.
    at(-50, -26, -4, seat.short ? [0.74, -0.64, 0.16] : [-0.2, -0.97, 0.1], 0.86, 0.12),
    at(-14, -8, 18, [0, -1, 0], 0.66, 0.2),
    at(22, -2, 18, [0, -1, 0], 0.62, 0.2),
    at(46, 0, -6, [0, -1, 0], 0.6, 0.2),
    at(16, -2, -34, [0, -1, 0], 0.55, 0.2),
    at(-20, -2, -32, [0, -1, 0], 0.55, 0.2),
    at(-50, 0, 0, [0.1, -1, 0], 0.84, 0.3),
    // The front of the knot.
    at(-33, 1, 34, [0.08, -1, 0], 0.92, 0.32),
    at(0, 3, 48, [0, -1, 0], 0.94, 0.32),
    at(33, 1, 34, [-0.08, -1, 0], 0.92, 0.32),
    at(50, 0, 0, [-0.1, -1, 0], 0.8, 0.3),
    at(24, -10, -36, [0.35, -0.94, 0], 0.5, 0.1),
    // Down behind it and up again, as long as it is not pulled up.
    fold(20, down * 0.5, -16, [0.55, -0.83, 0]),
    fold(14, down, -18, [0.7, -0.7, 0]),
    fold(9, down * 0.5, -20, [0.82, -0.56, 0]),
    // Up behind it, over its upper edge, and down under the front.
    at(3, -40 - up * 0.35, -20, [1, -0.1, 0], 0.6),
    at(0, -45 - up, -2, [1, 0, 0], 0.66 + 0.3 * high_),
    at(0, -41 - up * 0.3, 16, [1, 0, 0], 0.68 + 0.16 * high_),
    at(0, -22, 34, [1, 0, 0], 0.46),
    at(0, 14, 33, [1, 0, 0], 0.44),
    at(0, 48, 35, [1, 0, 0], 0.56),
    // The blade.
    free(kx + 1 * k, ky + (112 + 20 * loose) * k, 58, [1, 0, 0.02], 0.9),
    free(kx + 2 * k, ky + drop * 0.6, 44, [1, 0, -0.03]),
    free(kx, ky + drop * 0.8, 38, [1, 0, -0.02]),
    free(kx, ky + drop, 36, [1, 0, 0]),
  ];
}

const measure = (way: Way) => {
  const { rows, long, n } = way;
  long[0] = 0;
  for (let i = 1; i < n; i++) long[i] = long[i - 1] + Math.hypot(rows[i * 8] - rows[i * 8 - 8], rows[i * 8 + 1] - rows[i * 8 - 7], rows[i * 8 + 2] - rows[i * 8 - 6]);
  return way;
};

/** A smooth curve through the knobs, with the length along it. */
export function wayOf(list: readonly Knob[]): Way {
  const n = (list.length - 1) * FINE + 1;
  const rows = new Float32Array(n * NUMBERS);
  const all = list.map((a) => [...a.p, ...a.s, a.w, a.cone]);
  const t = [0];
  for (let i = 1; i < list.length; i++) t.push(t[i - 1] + Math.max(1, Math.hypot(...[0, 1, 2].map((c) => all[i][c] - all[i - 1][c]))));
  const slope = (i: number, c: number) => {
    const [a, b] = [Math.max(0, i - 1), Math.min(list.length - 1, i + 1)];
    if (a === i || b === i) return (all[b][c] - all[a][c]) / (t[b] - t[a]);
    const [h0, h1] = [t[i] - t[a], t[b] - t[i]];
    return (((all[i][c] - all[a][c]) / h0) * h1 + ((all[b][c] - all[i][c]) / h1) * h0) / (h0 + h1);
  };
  let o = 0;
  for (let i = 0; i < list.length - 1; i++) {
    const h = t[i + 1] - t[i];
    for (let f = 0; f < FINE; f++, o++) {
      const u = f / FINE;
      const [a, b, c, d] = [(1 + 2 * u) * (1 - u) ** 2, u * (1 - u) ** 2, u * u * (3 - 2 * u), u * u * (u - 1)];
      for (let m = 0; m < NUMBERS; m++) rows[o * NUMBERS + m] = a * all[i][m] + b * h * slope(i, m) + c * all[i + 1][m] + d * h * slope(i + 1, m);
    }
  }
  rows.set(all[list.length - 1], o * NUMBERS);
  return measure({ rows, long: new Float32Array(n), n });
}

/** Where a knob lies, as length from the end of the tail. */
export const lengthTo = (way: Way, knob: number) => way.long[Math.min(way.n - 1, Math.round(knob * FINE))];

/** The blade hangs from a place on the way: it leaves as the wrap goes, bends down, and keeps to its lane. */
function hanging(seat: Seat, way: Way, knob: number, tipY: number): Way {
  const { k, lane, words } = seat;
  const m = Math.min(way.n - 2, Math.floor(knob * FINE));
  const f = knob * FINE - m;
  const from = Array.from({ length: NUMBERS }, (_, c) => way.rows[m * 8 + c] + (way.rows[m * 8 + 8 + c] - way.rows[m * 8 + c]) * f);
  const go = [0, 1, 2].map((c) => way.rows[m * 8 + 8 + c] - way.rows[m * 8 + c]);
  const gl = Math.hypot(...go) || 1;
  const T = go.map((v) => v / gl);
  const s0 = from.slice(3, 6);
  const step = 6 * k;
  const more: number[] = [];
  const at = from.slice(0, 3);
  const deep = 6 + 46 * smoothstep(10 * k, 60 * k, from[2]);
  for (let i = 1; i < 260 && at[1] < tipY; i++) {
    const s = i * step;
    const bent = smoothstep(0, 78 * k, s);
    const low = smoothstep(words - 150 * k, words, at[1]);
    const goal = clamp(at[0], lane[0] * low + (lane[0] - (seat.short ? 14 : 66) * k) * (1 - low), lane[1]);
    const d = [T[0] * (1 - bent) + clamp((goal - at[0]) / (46 * k), -0.55, 0.55) * bent, T[1] * (1 - bent) + bent, T[2] * (1 - bent) + clamp((deep * k - at[2]) / (90 * k), -0.4, 0.4) * bent];
    const l = Math.hypot(d[0], d[1], d[2]) || 1;
    for (let c = 0; c < 3; c++) d[c] /= l;
    const last = Math.min(1, (tipY - at[1]) / Math.max(0.1, d[1] * step));
    for (let c = 0; c < 3; c++) at[c] += d[c] * step * (d[1] > 0.1 ? last : 1);
    // The band turns with it, by the shortest way.
    const cos = T[0] * d[0] + T[1] * d[1] + T[2] * d[2];
    const x = [T[1] * d[2] - T[2] * d[1], T[2] * d[0] - T[0] * d[2], T[0] * d[1] - T[1] * d[0]];
    const xs = (x[0] * s0[0] + x[1] * s0[1] + x[2] * s0[2]) / Math.max(0.05, 1 + cos);
    const side = [s0[0] * cos + x[1] * s0[2] - x[2] * s0[1] + x[0] * xs, s0[1] * cos + x[2] * s0[0] - x[0] * s0[2] + x[1] * xs, s0[2] * cos + x[0] * s0[1] - x[1] * s0[0] + x[2] * xs];
    const free = smoothstep(0, 110 * k, s);
    more.push(...at, ...side, from[6] + (1 - from[6]) * free, from[7] * (1 - free));
    if (last < 1 && d[1] > 0.1) break;
  }
  const n = m + 2 + more.length / NUMBERS;
  const rows = new Float32Array(n * NUMBERS);
  rows.set(way.rows.subarray(0, (m + 1) * NUMBERS));
  rows.set(from, (m + 1) * NUMBERS);
  rows.set(more, (m + 2) * NUMBERS);
  return measure({ rows, long: new Float32Array(n), n });
}

export interface Lie {
  way: Way;
  /** The tip of the blade, as length from the end of the tail. */
  tip: number;
  /** From here on nothing but its own weight holds the silk. */
  free: number;
  /** 1 = the end hangs and may swing. */
  swings: number;
}

/** How the whole tie lies in a pose. */
export function lie(seat: Seat, o: Pose): Lie {
  const { made } = o;
  const [k, floor] = [seat.k, seat.y + seat.drop];
  if (made < 3) {
    const step = Math.floor(made);
    const list = [KNOB.wrap, KNOB.over1, KNOB.back, KNOB.behind] as const;
    // At first both ends just hang beside each other.
    const knob = list[step] + (list[step + 1] - list[step]) * ease(made - step) + (step === 0 ? 0.6 * (1 - ease(made)) : 0);
    const way = hanging(seat, wayOf(knobs(seat, o)), knob, floor - 26 * k * made);
    return { way, tip: way.long[way.n - 1], free: lengthTo(way, knob) + 50 * k, swings: 1 };
  }
  const hang = Math.max(60 * k, seat.drop - 70 * k);
  const way = wayOf(knobs(seat, o, hang));
  const end = way.long[way.n - 1];
  if (made >= 5) return { way, tip: end, free: lengthTo(way, KNOB.out), swings: 1 };
  // Its own length stays the same while it is thrown up; then it comes out below.
  const start = lengthTo(way, KNOB.behind);
  const through = part(made, 4);
  return { way, tip: start + (hang - 18 * k) * (1 - through) + (end - start) * through, free: lengthTo(way, KNOB.out), swings: through };
}

/** Reads places along the way; ask with growing lengths. Beyond its end it goes straight on. */
export function reader(way: Way): (q: number, out: Place) => void {
  const { rows, long, n } = way;
  let i = 0;
  return (q, out) => {
    while (i > 0 && long[i] > q) i--;
    while (i < n - 2 && long[i + 1] < q) i++;
    const f = (q - long[i]) / Math.max(1e-3, long[i + 1] - long[i]);
    const g = clamp(f, 0, 1);
    const v = (m: number, by: number) => rows[i * 8 + m] + (rows[i * 8 + 8 + m] - rows[i * 8 + m]) * by;
    for (let c = 0; c < 3; c++) {
      out.p[c] = v(c, f);
      out.s[c] = v(3 + c, g);
    }
    out.w = v(6, g);
    out.cone = v(7, g);
  };
}

/** Half the width of the silk itself, by the way from its two ends, in css px. */
export function halfWidth(fromTip: number, fromTail: number, k: number): number {
  const [a, b] = [fromTip / k, fromTail / k];
  const blade = 70 - 43 * smoothstep(60, 900, a);
  const tail = 30 - 4 * smoothstep(40, 500, b);
  return Math.max(0.4, Math.min(blade, tail + Math.max(0, b - 500), a * 0.98, b * 0.98)) * k;
}
export { COUNT as KNOBS };
