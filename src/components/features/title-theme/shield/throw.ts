/**
 * The shield's motion: resting against the crates; taken up, held a beat in
 * the air; thrown flat and spinning in a long curve across the hero and back
 * (the film's throw and return); caught and set back on its lean. Pure: a
 * state and a step.
 *
 * Offsets are in shield radii from where its rim stands on the crate (x right,
 * y down). The drawn angles ease toward each phase's target, so every change
 * of pose is smooth.
 */

import { LEAN, type Pose } from "./pose";

export type Phase = "rest" | "lift" | "hold" | "fly" | "catch";

export interface Shield extends Pose {
  phase: Phase;
  /** Seconds in this phase. */
  t: number;
  /** Where its contact point is, from its place on the crate, in radii; and its size (1 = at rest, smaller = further away). */
  ox: number;
  oy: number;
  scale: number;
  /** A small rock on its lean (pointer, scroll): angle and its speed. */
  rock: number;
  rockV: number;
  /** Knocks since the last read (set down on the crate). */
  knocks: number;
}

/** The far point of the throw and how wide its loop is, in radii from the crate. */
export interface Throw {
  x: number;
  y: number;
  bulge: number;
}

const HALF = Math.PI / 2;
const TAU = Math.PI * 2;
/** How it rests: leaning back, turned a little away from the crate it leans on. */
export const REST_PHI = 0.3;
/** How high it is held before the throw (radii), and the phases' lengths (s). */
export const HOLD_Y = -0.62;
const LIFT_TIME = 0.5;
const HOLD_TIME = 0.62;
export const FLY_TIME = 1.7;
const CATCH_TIME = 0.75;
const SPIN = 21;

export function createShield(): Shield {
  return { phase: "rest", t: 0, alpha: LEAN, phi: REST_PHI, rho: 0, ox: 0, oy: 0, scale: 1, rock: 0, rockV: 0, knocks: 0 };
}

/** A click: take it up and throw it. False while it is already in hand or in the air. */
export function strike(s: Shield): boolean {
  if (s.phase !== "rest") return false;
  s.phase = "lift";
  s.t = 0;
  s.rock = 0;
  s.rockV = 0;
  return true;
}

/** A nudge while it rests (pointer wind, scroll): it rocks on its edge. */
export function nudge(s: Shield, push: number): void {
  if (s.phase !== "rest") return;
  s.rockV += Math.max(-2.2, Math.min(2.2, push));
}

const ease = (k: number) => k * k * (3 - 2 * k);
const toward = (v: number, goal: number, dt: number, rate: number) => v + (goal - v) * Math.min(1, dt * rate);

/** Where along the loop it is at share u of the flight (0..1 -> 0..2 PI): fast out, slow round the far turn, fast home. */
export function loopAngle(u: number): number {
  const c = Math.max(0, Math.min(1, u));
  return TAU * (c + 0.11 * Math.sin(TAU * c));
}

/** The point of the loop at angle th, from the hold point, in radii. */
export function loopPoint(th: number, to: Throw): { x: number; y: number } {
  const out = (1 - Math.cos(th)) / 2;
  return { x: to.x * out, y: (to.y - HOLD_Y) * out + to.bulge * Math.sin(th) };
}

/** Advances the shield; false once it is at rest. */
export function stepShield(s: Shield, dt: number, to: Throw): boolean {
  s.t += dt;
  switch (s.phase) {
    case "rest": {
      s.alpha = toward(s.alpha, LEAN, dt, 10);
      s.phi = toward(s.phi, REST_PHI, dt, 10);
      s.rockV += (-95 * s.rock - 5.5 * s.rockV) * dt;
      s.rock += s.rockV * dt;
      if (s.rock < -0.02) {
        // It cannot lean back through the crate: a soft knock.
        s.rock = -0.02;
        if (s.rockV < -0.25) s.knocks++;
        s.rockV = Math.abs(s.rockV) * 0.35;
      }
      const still = Math.abs(s.rock) < 0.0015 && Math.abs(s.rockV) < 0.02 && Math.abs(s.alpha - LEAN) < 0.002 && Math.abs(s.phi - REST_PHI) < 0.002;
      if (still) {
        s.rock = 0;
        s.rockV = 0;
        s.alpha = LEAN;
        s.phi = REST_PHI;
      }
      return !still;
    }
    case "lift": {
      // Taken up off the crate: it comes upright and square to us as it rises.
      const k = Math.min(1, s.t / LIFT_TIME);
      s.oy = HOLD_Y * ease(k);
      s.alpha = toward(s.alpha, HALF - 0.06, dt, 8);
      s.phi = toward(s.phi, 0, dt, 8);
      if (k >= 1) {
        s.phase = "hold";
        s.t = 0;
      }
      return true;
    }
    case "hold": {
      // Weighed for a beat, then drawn back for the throw.
      const k = Math.min(1, s.t / HOLD_TIME);
      const back = ease(Math.max(0, (k - 0.55) / 0.45));
      s.oy = HOLD_Y - 0.05 * Math.sin(k * Math.PI);
      s.ox = -0.3 * back;
      s.alpha = toward(s.alpha, HALF - 0.06 - 0.5 * back, dt, 9);
      s.phi = toward(s.phi, -0.55 * back, dt, 9);
      if (k >= 1) {
        s.phase = "fly";
        s.t = 0;
      }
      return true;
    }
    case "fly": {
      const u = Math.min(1, s.t / FLY_TIME);
      const th = loopAngle(u);
      const p = loopPoint(th, to);
      // Leaves from where it was drawn back to; that offset is gone by a tenth of the way.
      const lead = 1 - ease(Math.min(1, u / 0.1));
      s.ox = p.x - 0.3 * lead;
      s.oy = HOLD_Y + p.y;
      s.scale = 1 - 0.48 * ((1 - Math.cos(th)) / 2);
      // It flies nearly flat, face up, banking into the turn, spinning on its own axis.
      const home = ease(Math.max(0, (u - 0.86) / 0.14));
      s.alpha = toward(s.alpha, 0.5 + 0.22 * Math.sin(th) + (HALF - 0.56) * home, dt, 12);
      s.phi = toward(s.phi, 0.7 * Math.sin(th) * (1 - home), dt, 12);
      s.rho += SPIN * (1 - 0.75 * home) * dt;
      if (u >= 1) {
        s.phase = "catch";
        s.t = 0;
        s.ox = 0;
        s.oy = HOLD_Y;
        s.scale = 1;
        // Stop its spin at the nearest upright star.
        s.rho = s.rho % TAU;
        if (s.rho > Math.PI) s.rho -= TAU;
      }
      return true;
    }
    case "catch": {
      // Caught, turned upright, set down on its lean: one knock and a small rebound.
      const k = Math.min(1, s.t / CATCH_TIME);
      const down = Math.max(0, (k - 0.3) / 0.45);
      const fall = Math.min(1, down) ** 2;
      const landed = down >= 1;
      const since = landed ? (k - 0.75) * CATCH_TIME : 0;
      const bounce = landed ? 0.09 * Math.exp(-since / 0.07) * Math.abs(Math.sin(since * 26)) : 0;
      if (landed && (k - dt / CATCH_TIME - 0.3) / 0.45 < 1) s.knocks++;
      s.oy = HOLD_Y * (1 - fall) - bounce * 0.35;
      s.rho = toward(s.rho, 0, dt, 9);
      s.alpha = toward(s.alpha, landed ? LEAN : HALF - 0.08, dt, 11);
      s.phi = toward(s.phi, REST_PHI * Math.min(1, down), dt, 9);
      if (k >= 1) {
        s.phase = "rest";
        s.t = 0;
        s.oy = 0;
        s.rho = 0;
      }
      return true;
    }
  }
}

/** The pose to draw: the state plus its small rock. */
export function shownPose(s: Shield): Pose {
  return s.phase === "rest" ? { alpha: s.alpha + s.rock, phi: s.phi, rho: s.rho } : { alpha: s.alpha, phi: s.phi, rho: s.rho };
}
