/** Pure: the rings of the chart, how they turn and stop, when their lines meet, and where on them a point of the screen is. */
import { clamp, type Point } from "../kit/geometry";

/** Outer edge of the brass and of the four rings, shares of the radius. */
export const EDGES = [0.165, 0.375, 0.585, 0.795, 1] as const;
export const RINGS = 4;
/** They stop every 30 degrees; the four routes meet again every 90. */
export const NOTCH = Math.PI / 6;
export const MEETS = Math.PI / 2;
/** Where the routes cross the edges 0 .. 3, radians; each one comes four times round. */
export const CROSS = [0.1, 0.62, 0.21, 0.98] as const;

export interface Ring {
  a: number;
  w: number;
  /** Where the hand wants it. */
  want: number | null;
  /** Where it turns to by itself; without one it stops at the nearest notch. */
  goal: number | null;
}

/** The nearest angle to `a` that is a multiple of `step`. */
export const nearestTo = (a: number, step: number): number => Math.round(a / step) * step;
/** How far two neighbours are from having their lines meet, radians. */
export const gapOf = (inner: number, outer: number): number => {
  const d = outer - inner;
  return d - nearestTo(d, MEETS);
};

/** One step of a ring: heavy in the hand, runs on when let go, and comes to rest in a notch. */
export function turn(r: Ring, dt: number): void {
  if (r.want !== null) r.w += ((r.want - r.a) * 210 - r.w * 21) * dt;
  else if (r.goal === null && Math.abs(r.w) > 1.5) r.w *= Math.exp(-1.5 * dt);
  else r.w += (((r.goal ?? nearestTo(r.a + r.w * 0.12, NOTCH)) - r.a) * 46 - r.w * 8.5) * dt;
  r.w = clamp(r.w, -9, 9);
  r.a += r.w * dt;
  const stop = r.goal ?? nearestTo(r.a, NOTCH);
  if (r.want === null && Math.abs(r.w) < 0.006 && Math.abs(r.a - stop) < 0.002) [r.a, r.w, r.goal] = [stop, 0, null];
}

/** The chart in the room: middle, radius, how far the eye is; how it leans about its level axis. */
export interface Pose {
  x: number;
  y: number;
  r: number;
  eye: number;
  lean: number;
}
/** The point of the chart under a point of the screen, shares of the radius (the same sum as in the shader). */
export function onChart(p: Pose, x: number, y: number): Point {
  const [dx, dy] = [x - p.x, y - p.y];
  const [c, s] = [Math.cos(p.lean), Math.sin(p.lean)];
  const v = dy / (c - (dy * s) / p.eye || 1e-6);
  return { x: (dx * (1 + (v * s) / p.eye)) / p.r, y: v / p.r };
}
/** Which ring that is, 0 .. 3; the brass counts as the first one, all outside as the last. */
export const ringAt = (q: Point): number => {
  const r = Math.hypot(q.x, q.y);
  return Math.min(RINGS - 1, Math.max(0, EDGES.findIndex((e, i) => i > 0 && r < e) - 1 + (r >= 1 ? RINGS + 1 : 0)));
};
/** It lies still in a notch. */
export const rests = (r: Ring): boolean => r.want === null && r.goal === null && r.w === 0;
/** The rings whose lines run on into each other from ring `i`, itself among them. */
export function chainOf(rings: readonly Ring[], i: number): number[] {
  const meet = (k: number) => rests(rings[k]) && rests(rings[k + 1]) && Math.abs(gapOf(rings[k].a, rings[k + 1].a)) < 0.01;
  let [from, to] = [i, i];
  while (from > 0 && meet(from - 1)) from--;
  while (to < rings.length - 1 && meet(to)) to++;
  return Array.from({ length: to - from + 1 }, (_, k) => from + k);
}
/** From angle a to b the short way. */
export const between = (a: number, b: number): number => Math.atan2(Math.sin(b - a), Math.cos(b - a));
