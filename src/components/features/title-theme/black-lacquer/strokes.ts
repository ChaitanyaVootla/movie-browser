/** What a cut is: its path, its width, its end (pure). */
import { clamp, smoothstep, type Point } from "../kit";

export interface PathPoint extends Point {
  /** Way so far, px. */
  s: number;
}

/** One cut. It opens behind a head that runs along its path; both ends are thin as a hair. */
export interface Slash {
  path: PathPoint[];
  /** Half its greatest width, px. */
  wide: number;
  /** Which lip is thrown up. */
  side: 1 | -1;
  seed: number;
  hold: number;
  /** How far the head is, and how far it was when the field was cut last. */
  head: number;
  /** The hand has left it: the head flies on to the path's end. */
  loose: boolean;
  /** Speed of the head when it is loose, px/s. */
  speed: number;
  /** Thrown its drops already. */
  thrown: boolean;
}

export const LONGEST = 520;
export const SHORTEST = 150;

export const lengthOf = (path: readonly PathPoint[]): number => (path.length ? path[path.length - 1].s : 0);

export function extend(path: PathPoint[], x: number, y: number): number {
  const last = path[path.length - 1];
  const step = last ? Math.hypot(x - last.x, y - last.y) : 0;
  if (last && step < 1.5) return 0;
  path.push({ x, y, s: (last?.s ?? 0) + step });
  return step;
}

/** The path as a soft curve through its points. */
export function pointAt(path: readonly PathPoint[], s: number): Point {
  const n = path.length;
  if (n === 1) return path[0];
  let i = 1;
  while (i < n - 1 && path[i].s < s) i++;
  const [a, b] = [path[i - 1], path[i]];
  const [p, q] = [path[Math.max(0, i - 2)], path[Math.min(n - 1, i + 1)]];
  const t = clamp((s - a.s) / Math.max(1e-3, b.s - a.s), 0, 1);
  const mix = (v0: number, v1: number, v2: number, v3: number) => 0.5 * (2 * v1 + (v2 - v0) * t + (2 * v0 - 5 * v1 + 4 * v2 - v3) * t * t + (3 * v1 - v0 - 3 * v2 + v3) * t * t * t);
  return { x: mix(p.x, a.x, b.x, q.x), y: mix(p.y, a.y, b.y, q.y) };
}

export function directionAt(path: readonly PathPoint[], s: number): Point {
  const a = pointAt(path, Math.max(0, s - 14));
  const b = pointAt(path, Math.min(lengthOf(path), s + 14));
  const l = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { x: (b.x - a.x) / l, y: (b.y - a.y) / l };
}

/** Half the width at `s`: thin where it began and at its head, its belly nearer to the start. */
export function widthAt(c: Slash, s: number): number {
  const total = Math.max(c.head, 1);
  const lead = Math.min(150, total * 0.6);
  const trail = Math.min(90, total * 0.4);
  // It is thin before it is long.
  return c.wide * Math.min(1, 0.25 + total / 160) * smoothstep(-trail * 0.12, trail, s) ** 0.8 * clamp((c.head - s) / lead, 0, 1) ** 0.72;
}

/** The cut as the field needs it: x, y, way, half width for up to `max` points. */
export function sample(c: Slash, max: number): number[] {
  const out: number[] = [];
  const n = Math.max(2, Math.min(max, Math.ceil(c.head / 22) + 1));
  for (let i = 0; i < n; i++) {
    const s = (c.head * i) / (n - 1);
    const p = pointAt(c.path, s);
    out.push(p.x, p.y, s, widthAt(c, s));
  }
  return out;
}

/** A flick flies on a little past the hand, bending the way it already bent, and is never a mere nick. */
export function letFly(c: Slash, speed: number): void {
  const total = lengthOf(c.path);
  if (total < 2) return;
  const on = Math.max(SHORTEST - total, clamp(speed * 0.028, 26, 96));
  const [a, b] = [directionAt(c.path, Math.max(0, total - 60)), directionAt(c.path, total)];
  const bend = clamp(Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y), -0.25, 0.25) / 4;
  let angle = Math.atan2(b.y, b.x);
  const steps = Math.max(2, Math.round(on / 26));
  let { x, y } = c.path[c.path.length - 1];
  for (let i = 0; i < steps; i++) {
    angle += bend;
    x += (Math.cos(angle) * on) / steps;
    y += (Math.sin(angle) * on) / steps;
    extend(c.path, x, y);
  }
  c.loose = true;
  c.speed = Math.max(2600, speed);
}

/** A cut from here to there with a slight bow. */
export function straightSlash(from: Point, to: Point, bow: number, wide: number, seed: number, hold: number, speed: number): Slash {
  const path: PathPoint[] = [];
  const [dx, dy] = [to.x - from.x, to.y - from.y];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    const b = 4 * t * (1 - t) * bow;
    extend(path, from.x + dx * t - dy * b, from.y + dy * t + dx * b);
  }
  return { path, wide, side: seed % 2 < 1 ? 1 : -1, seed, hold, head: 0, loose: true, speed, thrown: false };
}

/** Bare ground a cut leaves open, px². */
export const areaOf = (c: Slash): number => c.head * c.wide * 1.35;
