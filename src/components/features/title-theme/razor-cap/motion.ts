/** How the cap hangs, tips and flies. Pure. */
import { smoothstep, springAtRest, stepSpring, type Spring } from "../kit";

/** Seconds from the flick to the hook. */
export const FLIGHT = 2.5;
const FLICK = 0.2;

export interface Cap {
  /** Swing about the letter it hangs on, radians. */
  swing: Spring;
  /** 0..1 tipped by a hand. */
  tip: Spring;
  tipTo: number;
  /** Seconds into the flight, or -1. */
  t: number;
  /** Seconds into a glint running along the edge, or -1. */
  glint: number;
}
export const createCap = (): Cap => ({ swing: { x: 0, v: 0 }, tip: { x: 0, v: 0 }, tipTo: 0, t: -1, glint: -1 });

export interface Flight {
  /** How far across (0..1 of the free way) and how high (0..1 of the arc). */
  across: number;
  up: number;
  /** Turns round its own middle. */
  spin: number;
  /** 0 = as it hangs, 1 = level, like a thrown plate. */
  level: number;
  /** The edge in the light. */
  flash: number;
}

/** Pure: where the thrown cap is after `t` seconds. It ends where it began. */
export function flightAt(t: number): Flight {
  const k = Math.min(1, Math.max(0, (t - FLICK) / (FLIGHT - FLICK)));
  const out = Math.sin(Math.PI * k);
  return {
    across: out * out,
    // It comes back higher than it went, to drop on to the letter.
    up: out * (0.7 + 0.55 * k) - 0.09 * Math.sin((Math.PI * Math.min(t, FLICK)) / FLICK),
    spin: 4 * smoothstep(0, 1, k * 0.96 + 0.04 * k * k),
    level: smoothstep(0, 0.16, k) * smoothstep(1, 0.8, k),
    flash: Math.exp(-(((k - 0.535) / 0.05) ** 2)),
  };
}

/** Pure: where the glint is on the edge (radians from the middle of the peak); far off when there is none. */
export const glintAt = (t: number): number => (t < 0 ? -9 : -1.5 + 3 * smoothstep(0, GLINT, t));
export const GLINT = 1.1;

export function stepCap(c: Cap, dt: number): boolean {
  stepSpring(c.swing, 0, dt, 1.15, 0.13);
  stepSpring(c.tip, c.tipTo, dt, 1.5, 0.42);
  if (c.glint >= 0) {
    c.glint += dt;
    if (c.glint > GLINT) c.glint = -1;
  }
  if (c.t >= 0) {
    c.t += dt;
    if (c.t >= FLIGHT) {
      c.t = -1;
      // Caught by the letter: the weight carries on.
      c.swing.x = 0.1;
      c.swing.v = -4.6;
      c.glint = 0;
    }
    return true;
  }
  return c.glint >= 0 || !(springAtRest(c.swing, 0, 0.0015) && springAtRest(c.tip, c.tipTo, 0.002));
}

export function flick(c: Cap): boolean {
  if (c.t < 0) {
    c.t = 0;
    c.glint = -1;
    c.tipTo = 0;
  }
  return true;
}
