/**
 * Weightlessness (pure): what is pushed floats on and turns, nothing holds it. Only after a while, very gently, does each
 * thing find its place again. Lengths in units: one unit = one css px while the title is 500 px wide.
 */
import { clamp } from "../kit/geometry";

/** The Earth's edge in the still, fitted to picture bPEmabz...: a circle, in shares of the still's width and height. */
export const EDGE = { x: 0.2824, y: 0.479, r: 1.753 };
/** The seven letters in the logo's own box: left, right, top, bottom. */
export const LETTERS: readonly (readonly [number, number, number, number])[] = [[0, 0.092, 0.041, 0.9464], [0.1903, 0.246, 0.0568, 0.9306], [0.334, 0.4197, 0, 0.9306], [0.5073, 0.584, 0.0568, 1], [0.6793, 0.6923, 0.0568, 0.9306], [0.7863, 0.8427, 0.0568, 0.9306], [0.927, 1, 0.0568, 0.9306]];

export interface Body {
  /** Its place, and how far it is from it. */
  x: number;
  y: number;
  ox: number;
  oy: number;
  vx: number;
  vy: number;
  /** Turned about its own x, y, z, and how fast it still turns. */
  turn: [number, number, number];
  spin: [number, number, number];
  /** Seconds since something last pushed it. */
  free: number;
  /** How it hangs when it has found its place. */
  rest: readonly [number, number, number];
  heavy: number;
}

export const body = (x: number, y: number, heavy: number, rest: readonly [number, number, number] = [0, 0, 0]): Body => ({ x, y, ox: 0, oy: 0, vx: 0, vy: 0, turn: [rest[0], rest[1], rest[2]], spin: [0, 0, 0], free: 99, rest, heavy });

const TAU = Math.PI * 2;
/** The short way round to where it belongs. */
const wrap = (a: number) => a - TAU * Math.round(a / TAU);
const FAR = 74;
const FLOATS = 1.3;
const [SIDE, UP, DOWN] = [27, 50, 7];

export function shove(b: Body, vx: number, vy: number, sx: number, sy: number, sz: number): void {
  b.vx += vx / b.heavy;
  b.vy += vy / b.heavy;
  const v = Math.hypot(b.vx, b.vy);
  if (v > 130) {
    b.vx *= 130 / v;
    b.vy *= 130 / v;
  }
  [sx, sy, sz].forEach((s, i) => (b.spin[i] = clamp(b.spin[i] + s / b.heavy, -2.6, 2.6)));
  b.free = 0;
}

/** One step for all; `upright` = letters: they never turn so far that nobody can read them. True while anything still floats. */
export function float(bodies: readonly Body[], dt: number, upright: boolean): boolean {
  let moves = false;
  const n = Math.max(1, Math.ceil(dt / 0.02));
  const h = dt / n;
  for (const b of bodies) {
    if (b.free > 90) continue;
    for (let i = 0; i < n; i++) {
      b.free += h;
      // Nothing for a while, then as soft as breath.
      const k = clamp((b.free - FLOATS) / 2.2, 0, 1);
      const pull = 1.9 * k * k;
      const slow = Math.exp(-h * (0.75 + 1.75 * k));
      b.vx = (b.vx - b.ox * pull * h) * slow;
      b.vy = (b.vy - b.oy * pull * h) * slow;
      b.ox += b.vx * h;
      b.oy += b.vy * h;
      if (upright) {
        // The title stays a title: room upwards, little to the sides, hardly any down to the texts.
        const [x, y] = [clamp(b.ox, -SIDE, SIDE), clamp(b.oy, -UP, DOWN)];
        if (x !== b.ox) b.vx *= -0.25;
        if (y !== b.oy) b.vy *= -0.25;
        [b.ox, b.oy] = [x, y];
      }
      const far = Math.hypot(b.ox, b.oy) / FAR;
      if (far > 1) {
        b.ox /= far;
        b.oy /= far;
      }
      for (let a = 0; a < 3; a++) {
        const off = wrap(b.turn[a] - b.rest[a]);
        const most = upright ? (a === 1 ? 0.85 : 0.42) : 99;
        const back = Math.max(0, Math.abs(off) - most) * Math.sign(off) * 60;
        b.spin[a] = (b.spin[a] - (off * pull + back) * h) * slow;
        const to = off + b.spin[a] * h;
        b.turn[a] = b.rest[a] + (upright ? clamp(to, -most * 1.4, most * 1.4) : to);
      }
    }
    const still = Math.hypot(b.ox, b.oy) < 0.2 && Math.hypot(b.vx, b.vy) < 0.4 && b.turn.every((t, a) => Math.abs(wrap(t - b.rest[a])) < 0.005 && Math.abs(b.spin[a]) < 0.008);
    if (still && b.free > FLOATS) {
      Object.assign(b, { ox: 0, oy: 0, vx: 0, vy: 0, free: 99 });
      b.turn = [...b.rest];
      b.spin = [0, 0, 0];
    } else moves = true;
  }
  return moves;
}

/** First two axes of the turned thing, in the room: x right, y down, z towards us. */
export function axes(ax: number, ay: number, az: number): [x: [number, number, number], y: [number, number, number]] {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(ax), Math.sin(ax), Math.cos(ay), Math.sin(ay), Math.cos(az), Math.sin(az)];
  return [[cz * cy, sz * cy, -sy], [cz * sy * sx - sz * cx, sz * sy * sx + cz * cx, cy * sx]];
}

/** Wreckage: place, half sizes, kind (0 gold foil, 1 solar cells, 2 painted sheet, 3 strut), how it hangs. */
export type Wreck = readonly [x: number, y: number, a: number, b: number, c: number, kind: 0 | 1 | 2 | 3, rest: readonly [number, number, number]];
export const WRECKS: readonly Wreck[] = [
  [342, -168, 38, 25, 1.2, 1, [0.55, 0.42, 0.42]], [92, -128, 19, 14, 0.8, 0, [-0.6, 0.7, 0.3]], [226, -92, 25, 1.7, 1.7, 3, [0.3, 0.5, -0.62]], [470, -96, 14, 10, 1, 2, [0.6, 0.5, -0.3]], [-14, -52, 7, 5, 0.6, 0, [0.4, -0.5, 0.8]],
  [604, 34, 17, 12, 0.8, 0, [0.5, 0.75, 0.5]], [752, 28, 21, 14, 1, 1, [0.7, 0.4, -0.35]], [668, -214, 11, 8, 0.8, 2, [-0.6, 0.4, 0.9]], [716, 128, 30, 1.8, 1.8, 3, [0.2, 0.7, 0.5]], [618, 186, 24, 17, 1.1, 2, [0.5, 0.65, 0.22]], [842, 176, 9, 6, 0.6, 0, [0.4, 0.6, 0.2]], [930, -196, 13, 9, 0.8, 1, [-0.5, -0.5, 0.7]], [574, -176, 6, 4, 0.5, 0, [0.2, 0.6, 1.1]], [792, 226, 6, 4.5, 0.6, 2, [0.9, 0.3, 0.4]],
];
export const WRECKS_PHONE: readonly Wreck[] = [
  [148, -46, 27, 18, 1.2, 1, [-0.4, 0.45, 0.35]], [6, -52, 15, 11, 0.8, 0, [-0.6, 0.6, 0.3]], [262, -54, 22, 1.8, 1.8, 3, [0.3, 0.5, -0.5]], [492, -56, 17, 12, 0.9, 0, [-0.5, -0.7, 0.4]], [530, 20, 9, 7, 0.8, 2, [0.7, 0.3, 0.8]], [-30, 34, 8, 6, 0.7, 2, [0.4, -0.5, 0.8]], [404, -40, 7, 5, 0.6, 1, [0.5, 0.6, 0.2]], [528, 214, 13, 9, 0.8, 1, [0.6, 0.6, 0.4]], [-26, 206, 13, 9, 0.8, 0, [0.5, -0.6, 0.3]],
];
