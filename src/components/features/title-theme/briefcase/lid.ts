/**
 * The lid's one move (up a hand's width, held, down), the light that comes with
 * it, the thump when it lands, and the slow swell of gold along the seam while
 * it is shut. Pure; unit-tested.
 */

import { clamp, smoothstep } from "../kit/geometry";

/** Seconds: the lift and the close (the hold between is a param). */
export const LIFT_S = 0.95;
export const CLOSE_S = 0.62;

export type LidPhase = "shut" | "lifting" | "open" | "closing";

export interface LidState {
  /** 0 shut .. 1 a hand's width up. */
  open: number;
  /** 0..1: how much light is out. */
  glow: number;
  phase: LidPhase;
}

const easeOutCubic = (u: number) => 1 - (1 - u) ** 3;
const easeInOutSine = (u: number) => 0.5 - 0.5 * Math.cos(Math.PI * u);

/** The lid `t` seconds after the click, staying up for `hold` seconds. */
export function lidAt(t: number, hold: number): LidState {
  let open: number;
  let phase: LidPhase;
  if (t < 0 || t >= LIFT_S + hold + CLOSE_S) return { open: 0, glow: 0, phase: "shut" };
  if (t < LIFT_S) {
    open = easeOutCubic(t / LIFT_S);
    phase = "lifting";
  } else if (t < LIFT_S + hold) {
    open = 1;
    phase = "open";
  } else {
    // Eases off the top, lands at speed (it is let go).
    const u = (t - LIFT_S - hold) / CLOSE_S;
    open = 1 - easeInOutSine(u) ** 1.5;
    phase = "closing";
  }
  // The light is out as soon as there is a crack, and shimmers a little while it is held.
  const shimmer = phase === "open" || phase === "lifting" ? 0.05 * Math.sin(t * 5.3) * open : 0;
  return { open, glow: clamp(smoothstep(0.02, 0.55, open) + shimmer, 0, 1), phase };
}

/** How long the whole move takes. */
export const lidDuration = (hold: number): number => LIFT_S + hold + CLOSE_S;

/** A swell of the seam's light: 0 -> `peak` -> 0 over `dur` seconds. */
export function swellAt(t: number, dur: number, peak: number): number {
  if (t <= 0 || t >= dur) return 0;
  return peak * Math.sin((Math.PI * t) / dur) ** 2;
}

/** How near the pointer is: 1 on the case, 0 from `far` case widths away. */
export function nearness(dx: number, dy: number, W: number, far = 2.2): number {
  return 1 - smoothstep(0.45 * W, far * W, Math.hypot(dx, dy));
}

export interface Jolt {
  y: number;
  v: number;
}

/** The case gives a little when the latches go and when the lid lands: a stiff, well damped spring. */
export function stepJolt(j: Jolt, dt: number): boolean {
  if (j.y === 0 && j.v === 0) return false;
  const w = (Math.PI * 2) / 0.24;
  const n = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / n;
  for (let i = 0; i < n; i++) {
    j.v += (-w * w * j.y - 2 * 0.45 * w * j.v) * h;
    j.y += j.v * h;
  }
  if (Math.abs(j.y) < 0.03 && Math.abs(j.v) < 0.6) {
    j.y = 0;
    j.v = 0;
    return false;
  }
  return true;
}
