/** What the prophecy does over time. Pure. */
import { clamp, smoothstep, stepSpring, type Spring } from "../kit";

/** Seconds from the touch until it is asleep again. */
export const VISION = 6.2;
export interface Vision {
  /** How bright the mist burns (1 = at rest). */
  light: number;
  /** How far the face has formed, 0..1. */
  shape: number;
  /** Its mouth, 0..1. */
  speak: number;
  /** Turning speed (1 = at rest). */
  spin: number;
  /** Hairlines, 0..1: they run in two jumps, then close. */
  crack: number;
  /** A jolt when the glass gives, px-free -1..1. */
  jolt: number;
}
const REST: Vision = { light: 1, shape: 0, speak: 0, spin: 1, crack: 0, jolt: 0 };
/** `t` seconds after the touch (negative = nothing happened). */
export function vision(t: number): Vision {
  if (t < 0 || t >= VISION) return { ...REST };
  const wake = smoothstep(0, 0.9, t) * (1 - smoothstep(2.35, 3.0, t));
  const dim = smoothstep(2.4, 3.1, t) * (1 - smoothstep(4.1, VISION, t));
  const flash = t > 2.3 ? Math.exp(-(t - 2.3) * 9) : 0;
  const crack = 0.52 * smoothstep(1.95, 2.05, t) + 0.48 * smoothstep(2.28, 2.4, t);
  return {
    light: 1 + 0.75 * wake + 1.5 * flash - 0.72 * dim,
    shape: smoothstep(0.75, 1.75, t) * (1 - smoothstep(2.3, 2.75, t)),
    speak: t > 1.3 && t < 2.5 ? 0.5 + 0.5 * Math.sin(t * 11) : 0,
    spin: 1 + 7 * smoothstep(0, 0.35, t) * (1 - smoothstep(0.7, 1.5, t)) + 5 * smoothstep(2.3, 2.45, t) * (1 - smoothstep(2.6, 3.4, t)),
    crack: crack * (1 - smoothstep(3.7, 5.6, t)),
    jolt: (t > 1.95 ? Math.exp(-(t - 1.95) * 14) : 0) * Math.sin(t * 90) * 0.6 + flash * Math.sin(t * 110),
  };
}

/** Where the mist presses against the glass: a soft spring per axis, so it pours over rather than follows. */
export interface Gather {
  x: Spring;
  y: Spring;
  k: Spring;
}
export const createGather = (): Gather => ({ x: { x: 0, v: 0 }, y: { x: 0, v: 0 }, k: { x: 0, v: 0 } });
/** The pull of a pointer `dx`, `dy` (ball radii from the middle, y up): full on the glass, gone at 2.4 radii. */
export function pull(dx: number, dy: number): { x: number; y: number; k: number } {
  const d = Math.hypot(dx, dy);
  const s = d > 0.92 ? 0.92 / d : 1;
  return { x: dx * s, y: dy * s, k: clamp((2.4 - d) / 1.2, 0, 1) };
}
export function stepGather(g: Gather, to: { x: number; y: number; k: number }, dt: number): boolean {
  stepSpring(g.k, to.k, dt, 0.7, 1);
  if (to.k > 0) {
    stepSpring(g.x, to.x, dt, 1.1, 0.95);
    stepSpring(g.y, to.y, dt, 1.1, 0.95);
  }
  return Math.abs(g.k.x - to.k) > 0.01 || Math.abs(g.k.v) > 0.02 || (to.k > 0 && Math.hypot(g.x.x - to.x, g.y.x - to.y) > 0.01);
}
/** As a vector in ball space whose length is the strength; it sits on the near side of the glass. */
export function gatherVector(g: Gather): [number, number, number] {
  const k = clamp(g.k.x, 0, 1);
  const z = Math.sqrt(Math.max(0.02, 1 - g.x.x * g.x.x - g.y.x * g.y.x));
  const l = Math.hypot(g.x.x, g.y.x, z) || 1;
  return [(g.x.x / l) * k, (g.y.x / l) * k, (z / l) * k];
}
