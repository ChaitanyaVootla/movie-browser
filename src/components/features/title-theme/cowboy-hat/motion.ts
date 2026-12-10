/**
 * The hat's motion: hanging on a corner and swinging there in the pointer's
 * wind (a damped pendulum about the hook), and the toss to another corner
 * (an arc with one full turn head over heels). Pure.
 */

import type { Perch } from "./layout";

export interface Hat {
  /** The perch it hangs on (or flies to). */
  at: number;
  /** Swing about the hook, radians from the perch's hang angle, and its speed. */
  swing: number;
  swingV: number;
  /** How far the wind has lifted it off the hook, in hat widths (0..), and its speed. */
  hop: number;
  hopV: number;
  /** The toss: where from, progress 0..1 (null = hanging). */
  flight: { from: number; fromAngle: number; k: number; turns: number; height: number } | null;
  /** A squash on landing (0..1), decaying. */
  squash: number;
}

export interface HatPose {
  x: number;
  y: number;
  angle: number;
  /** 1 = seen from the side as it hangs; a little less as it tumbles toward and away from the viewer. */
  face: number;
  squash: number;
}

const FLIGHT_TIME = 0.95;
const STIFF = 26;
const DAMP = 2.6;

export function createHat(at = 0): Hat {
  return { at, swing: 0, swingV: 0, hop: 0, hopV: 0, flight: null, squash: 0 };
}

/** Wind at the hat: `vx`, `vy` in hat widths per second, already faded by distance. */
export function blow(hat: Hat, vx: number, vy: number): void {
  if (hat.flight) return;
  // Wind from the left pushes the low side round; an updraught lifts it off the hook.
  hat.swingV += Math.max(-4, Math.min(4, vx * 0.55));
  hat.hopV += Math.max(0, Math.min(2.2, -vy * 0.3 + Math.abs(vx) * 0.1));
}

/** Toss it to perch `to` (a different one). `height` = the arc's rise in hat widths. False while it flies. */
export function toss(hat: Hat, to: number, perches: readonly Perch[], height: number): boolean {
  if (hat.flight || to === hat.at || !perches[to]) return false;
  const from = hat.at;
  const dir = Math.sign(perches[to].x - perches[from].x) || 1;
  hat.flight = { from, fromAngle: perches[from].hang + hat.swing, k: 0, turns: dir, height };
  hat.at = to;
  hat.swing = 0;
  hat.swingV = 0;
  hat.hop = 0;
  hat.hopV = 0;
  return true;
}

/** The perch a click at x asks for: the nearest one that is not the current. */
export function targetPerch(hat: Hat, perches: readonly Perch[], x: number): number {
  let best = -1;
  for (let i = 0; i < perches.length; i++) {
    if (i === hat.at) continue;
    if (best < 0 || Math.abs(perches[i].x - x) < Math.abs(perches[best].x - x)) best = i;
  }
  return best;
}

/** Advances the hat; false once it hangs still. */
export function stepHat(hat: Hat, dt: number): boolean {
  hat.squash *= Math.exp(-dt * 7);
  if (hat.squash < 0.01) hat.squash = 0;
  if (hat.flight) {
    hat.flight.k += dt / FLIGHT_TIME;
    if (hat.flight.k >= 1) {
      // It lands a little past its hang and rocks back.
      hat.swing = 0.42 * hat.flight.turns;
      hat.swingV = -1.5 * hat.flight.turns;
      hat.squash = 1;
      hat.flight = null;
    }
    return true;
  }
  hat.swingV += (-STIFF * hat.swing - DAMP * hat.swingV) * dt;
  hat.swing += hat.swingV * dt;
  // It cannot swing right round the letter.
  if (Math.abs(hat.swing) > 0.75) {
    hat.swing = Math.sign(hat.swing) * 0.75;
    hat.swingV *= -0.3;
  }
  hat.hopV += (-60 * hat.hop - 9 * hat.hopV) * dt;
  hat.hop += hat.hopV * dt;
  if (hat.hop < 0) {
    hat.hop = 0;
    hat.hopV = Math.abs(hat.hopV) * 0.25;
  }
  const still = Math.abs(hat.swing) < 0.002 && Math.abs(hat.swingV) < 0.01 && hat.hop < 0.002 && Math.abs(hat.hopV) < 0.02 && hat.squash === 0;
  if (still) {
    hat.swing = 0;
    hat.swingV = 0;
    hat.hop = 0;
    hat.hopV = 0;
  }
  return !still;
}

/** Where the hat's hook point is and how it is turned. `S` = the hat's width in px. */
export function hatPose(hat: Hat, perches: readonly Perch[], S: number): HatPose {
  const to = perches[hat.at];
  const f = hat.flight;
  if (!f) return { x: to.x, y: to.y - hat.hop * S, angle: to.hang + hat.swing, face: 1, squash: hat.squash };
  const from = perches[f.from];
  const k = f.k;
  // Leaves quickly, hangs at the top, comes down onto the corner.
  const e = k * k * (3 - 2 * k);
  const x = from.x + (to.x - from.x) * e;
  const base = from.y + (to.y - from.y) * e;
  const y = base - 4 * f.height * S * k * (1 - k);
  // One full turn in the direction it travels, ending a little past the new hang.
  const end = to.hang + 0.42 * f.turns;
  const angle = f.fromAngle + (end + f.turns * Math.PI * 2 - f.fromAngle) * e;
  return { x, y, angle, face: 0.8 + 0.2 * Math.cos(e * Math.PI * 4), squash: 0 };
}
