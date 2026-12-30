/**
 * Six feet that hold on. A foot on the ground does not move, whatever the body does; it lifts only when the body has gone
 * too far from it, three at a time (fore and hind of one side with the middle one of the other), and the others carry.
 * Pure.
 */
import type { V3 } from "./vec";

export interface Foot {
  at: V3;
  from: V3;
  to: V3;
  /** 1 = on the ground. */
  t: number;
  /** Seconds until it lifts. */
  wait: number;
  span: number;
}
const TRIPODS = [[0, 3, 4], [1, 2, 5]] as const;

export const footAt = (at: V3): Foot => ({ at: [...at], from: [...at], to: [...at], t: 1, wait: 0, span: 0.16 });
export const planted = (f: Foot): boolean => f.t >= 1;
const gap = (a: V3, b: V3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export interface Gait {
  feet: Foot[];
  /** The three that went last. */
  last: 0 | 1;
}
export const newGait = (at: readonly V3[]): Gait => ({ feet: at.map(footAt), last: 1 });

export function lift(f: Foot, to: V3, wait: number, span: number): void {
  f.from = [...f.at];
  f.to = [...to];
  f.t = 0;
  f.wait = wait;
  f.span = span;
}

/** `want(i, ahead)` = the hold foot i would like, for the body `ahead` seconds from now. Returns whether any foot is in the air. */
export function stepGait(g: Gait, dt: number, size: number, walking: boolean, want: (i: number, ahead: number) => V3, tempo = 1): boolean {
  const { feet } = g;
  let up = false;
  for (let i = 0; i < 6; i++) {
    const f = feet[i];
    if (planted(f)) continue;
    up = true;
    if (f.wait > 0) {
      f.wait -= dt;
      continue;
    }
    f.t = Math.min(1, f.t + dt / f.span);
    // It may still change its mind in the first half of the way.
    if (f.t < 0.55) f.to = want(i, walking ? (1 - f.t) * f.span + 0.12 : 0);
    const k = f.t;
    const s = k * k * (3 - 2 * k);
    const high = Math.sin(Math.PI * Math.min(1, k * 1.08)) * (0.045 * size + 0.24 * gap(f.from, f.to));
    f.at = k >= 1 ? [...f.to] : [f.from[0] + (f.to[0] - f.from[0]) * s, f.from[1] + (f.to[1] - f.from[1]) * s + Math.max(0, high), f.from[2] + (f.to[2] - f.from[2]) * s + Math.max(0, high) * 0.25];
  }
  if (up) return true;
  const most = size * (walking ? 0.15 : 0.13);
  const off = TRIPODS.map((t) => Math.max(...t.map((i) => gap(feet[i].at, want(i, 0)))));
  if (Math.max(...off) < most) return false;
  const next = walking ? ((1 - g.last) as 0 | 1) : off[0] > off[1] ? 0 : 1;
  const go = off[next] > most * 0.5 ? next : ((1 - next) as 0 | 1);
  g.last = go;
  for (const i of TRIPODS[go]) {
    const to = want(i, walking ? 0.28 : 0);
    if (!walking && gap(feet[i].at, to) < size * 0.05) continue;
    // Behind first, then the middle, then the front: the wave of a real step.
    lift(feet[i], to, [0.05, 0.025, 0][i >> 1] / tempo, (walking ? 0.15 : 0.19) / tempo);
  }
  return true;
}
