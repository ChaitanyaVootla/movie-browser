/** What pushes the doors, and what stops them. Pure. */
import { clamp, lerp, smoothstep, stepSpring } from "../kit";
import { LIMIT } from "./geometry";

/** How far each leaf stands open when nothing pushes it. */
export const REST = [0.14, 0.17] as const;
/** Seconds from the shove until the last finger is gone. */
export const SHOVE = 3.5;

interface Spring {
  x: number;
  v: number;
}
export interface DoorsState {
  left: Spring;
  right: Spring;
  /** The padlock on its chain. */
  lock: Spring;
  /** Seconds since the shove, -1 = nothing. */
  t: number;
  /** A pointer is near: something has noticed. */
  near: boolean;
  /** Seconds since it noticed, -1 = it has gone by. */
  lurk: number;
  /** 1 just as the chain snaps tight, then dying. */
  snap: number;
}
export const createDoors = (): DoorsState => ({ left: { x: REST[0], v: 0 }, right: { x: REST[1], v: 0 }, lock: { x: 0, v: 0 }, t: -1, near: false, lurk: -1, snap: 0 });

export function shove(s: DoorsState): boolean {
  if (s.t >= 0) return true;
  s.t = 0;
  return true;
}
export function notice(s: DoorsState, near: boolean): boolean {
  if (near === s.near) return false;
  s.near = near;
  if (near && s.t < 0) s.lurk = 0;
  return true;
}
export const LURK = 1.9;

/** Two throws of a shoulder, then a steady weight against the chain. */
function push(t: number): { to: number; hz: number } {
  if (t < 0.2) return { to: 0.75, hz: 4.2 };
  if (t < 0.52) return { to: 0.2, hz: 2.4 };
  if (t < 0.72) return { to: 0.75, hz: 3.6 };
  if (t < 2.75) return { to: LIMIT * (0.955 + 0.04 * Math.sin(t * 11) * Math.sin(t * 3.1)), hz: 3 };
  return { to: 0, hz: 1.35 };
}

/** One step; false when everything hangs still. */
export function stepDoors(s: DoorsState, dt: number): boolean {
  const before = s.left.v + s.right.v;
  if (s.lurk >= 0) {
    s.lurk += dt;
    if (s.lurk > LURK) s.lurk = -1;
  }
  const lean = s.near ? (s.lurk >= 0 ? 0.13 * smoothstep(0, 0.5, s.lurk) : 0.05) : 0;
  const p = s.t >= 0 && s.t < 2.75 ? push(s.t) : null;
  stepSpring(s.left, p ? p.to : REST[0] + lean, dt, p?.hz ?? 1.35, p ? 0.5 : 0.3);
  stepSpring(s.right, p ? p.to * 0.98 : REST[1] + lean * 0.8, dt, p?.hz ?? 1.15, p ? 0.5 : 0.3);
  // The chain lets the two go only so far together, the stop in the frame lets neither shut past it.
  const over = s.left.x + s.right.x - LIMIT * 2;
  if (over > 0) {
    s.left.x -= over / 2;
    s.right.x -= over / 2;
    const hit = s.left.v + s.right.v;
    if (hit > 0) {
      if (hit > 1.2) s.snap = Math.max(s.snap, clamp(hit / 9, 0.25, 1));
      s.left.v -= hit * 0.62;
      s.right.v -= hit * 0.62;
    }
  }
  for (const leaf of [s.left, s.right])
    if (leaf.x < 0.02) {
      leaf.x = 0.02;
      leaf.v = Math.abs(leaf.v) * 0.3;
    }
  s.lock.v += (s.left.v + s.right.v - before) * 0.35;
  stepSpring(s.lock, 0, dt, 2.1, 0.13);
  s.lock.x = clamp(s.lock.x, -0.7, 0.7);
  s.snap *= Math.exp(-dt * 5);
  if (s.snap < 0.01) s.snap = 0;
  if (s.t >= 0) {
    s.t += dt;
    if (s.t > SHOVE) s.t = -1;
  }
  const quiet = (a: Spring, to: number) => Math.abs(a.x - to) < 0.0015 && Math.abs(a.v) < 0.006;
  const still = s.t < 0 && s.lurk < 0 && !s.snap && quiet(s.left, REST[0] + lean) && quiet(s.right, REST[1] + lean * 0.8) && Math.abs(s.lock.x) < 0.016 && Math.abs(s.lock.v) < 0.16;
  return !still;
}

/** How far each finger of a hand is through the gap at `t` after the shove. */
export function handAt(t: number, hand: 0 | 1): [number, number, number, number] {
  const one = (i: number) => {
    // The upper hand comes index first; the lower one gropes from the other side, later.
    const order = hand === 0 ? i : 3 - i;
    const from = 0.62 + hand * 0.42 + order * 0.13;
    const to = 2.62 + hand * 0.16 + (3 - order) * 0.07;
    const out = smoothstep(from, from + 0.42, t) * (1 - smoothstep(to, to + 0.45, t));
    // Holding on, they work.
    const work = 0.5 + 0.5 * Math.sin(t * 7.5 + i * 1.9 + hand * 2.4);
    return out * lerp(1, 0.84, work * smoothstep(from + 0.5, from + 0.9, t));
  };
  return t < 0 ? [0, 0, 0, 0] : [one(0), one(1), one(2), one(3)];
}

/** Where the pale thing is behind the gap, and how much it shows. */
export function lurkAt(t: number): [number, number] {
  if (t < 0) return [0, 0];
  const k = t / LURK;
  return [lerp(-0.26, 0.24, smoothstep(0.05, 0.95, k)), smoothstep(0.02, 0.3, k) * (1 - smoothstep(0.7, 0.98, k))];
}
