/** Drinking it, turning the straws, and two tired neon tubes. Pure; seconds. */
import { clamp, smoothstep, stepSpring, type Spring } from "../kit";

/** Sunk this far, the glass is empty. */
export const EMPTY = 1.08;
export const DRINK_SECONDS = 2.5;
const FILL_SECONDS = 1.9;
export const REFILL_AFTER = 5.5;

export interface Shake {
  phase: "full" | "drinking" | "empty" | "filling";
  t: number;
  drop: number;
  /** How far the straws lean and roll, -1..1, and where the pointer wants them. */
  straw: Spring;
  aim: number;
  /** Bubbles in the shake 0..1, and how far they have risen. */
  fizz: number;
  rise: number;
}
export const createShake = (): Shake => ({ phase: "full", t: 0, drop: 0, straw: { x: 0, v: 0 }, aim: 0, fizz: 0, rise: 0 });

/** A click: drink it, or call for the next one. */
export function order(s: Shake): boolean {
  if (s.phase === "full") s.phase = "drinking";
  else if (s.phase === "empty") s.phase = "filling";
  else return false;
  s.t = 0;
  return true;
}
/** The pointer is near: the straws lean to it (`aim` -1..1), with a push from its speed. */
export function stir(s: Shake, aim: number, push: number): void {
  s.aim = clamp(aim, -1, 1);
  s.straw.v = clamp(s.straw.v + push, -7, 7);
}
/** One step; true while anything moves. An empty glass only waits: the runner calls order() again after REFILL_AFTER. */
export function stepShake(s: Shake, dt: number): boolean {
  if (s.phase === "drinking") {
    s.t += dt;
    const k = clamp(s.t / DRINK_SECONDS, 0, 1);
    // One long pull, a breath, and the noisy rest.
    const pull = 0.72 * smoothstep(0.04, 0.56, k) + 0.28 * smoothstep(0.66, 0.97, k);
    const rattle = k > 0.68 ? 0.012 * Math.sin(s.t * 61) * (1 - k) * 3 : 0;
    s.drop = EMPTY * pull + rattle;
    s.straw.v += (k > 0.66 ? 9 : 2.5) * Math.sin(s.t * 47) * dt * 6;
    s.fizz = smoothstep(0.05, 0.2, k) * (1 - smoothstep(0.9, 1, k));
    if (k >= 1) {
      s.phase = "empty";
      s.t = 0;
      s.drop = EMPTY;
    }
  } else if (s.phase === "filling") {
    s.t += dt;
    const k = clamp(s.t / FILL_SECONDS, 0, 1);
    s.drop = EMPTY * (1 - smoothstep(0, 1, k));
    s.fizz = 0.8 * Math.sin(k * Math.PI);
    if (k >= 1) {
      s.phase = "full";
      s.t = 0;
      s.drop = 0;
    }
  } else s.fizz = 0;
  if (s.fizz > 0) s.rise += dt * 0.34;
  stepSpring(s.straw, s.aim, dt, 1.5, 0.26);
  const rest = Math.abs(s.straw.x - s.aim) < 0.006 && Math.abs(s.straw.v) < 0.03;
  if (rest) s.straw = { x: s.aim, v: 0 };
  return s.phase === "drinking" || s.phase === "filling" || !rest;
}

/** One neon tube that drops out now and then: how bright, over the half second it takes to catch itself. */
const FAULTS: readonly (readonly (readonly [number, number])[])[] = [
  [[0, 0.08], [0.07, 0.7], [0.11, 0.05], [0.24, 0.85], [0.28, 0.3], [0.33, 1]],
  [[0, 0.35], [0.05, 1], [0.12, 0.1], [0.46, 0.6], [0.5, 0.15], [0.56, 1]],
  [[0, 0.5], [0.04, 0.9], [0.09, 0.4], [0.14, 1]],
];
export const FAULT_SECONDS = 0.6;
export const FAULT_KINDS = FAULTS.length;
export function tubeAt(kind: number, t: number): number {
  let on = 1;
  if (t < 0) return on;
  for (const [at, level] of FAULTS[kind % FAULTS.length]) if (t >= at) on = level;
  return on;
}
