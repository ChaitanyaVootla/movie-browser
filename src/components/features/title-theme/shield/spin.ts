/**
 * The shield's motion: leaning at rest, spun on its edge, ringing down flat
 * like a dropped lid, lying there, kicked back up, falling back to its lean.
 * Pure: a state and a step.
 *
 * The ring-down is Euler's disk. As the disc sinks (alpha -> 0) the point it
 * touches runs round the rim faster and faster (about 1 / sqrt(sin alpha)),
 * while the disc itself hardly turns (its paint turns at phi' * (1 - cos alpha)),
 * and it stops dead. The speed is capped where a 60 fps screen would alias it.
 */

import { LEAN, type Pose } from "./pose";

export type Phase = "lean" | "flick" | "spin" | "ring" | "flat" | "kick" | "respin" | "settle";

export interface Shield extends Pose {
  phase: Phase;
  /** Seconds in this phase. */
  t: number;
  /** Turn rate round the vertical, rad/s. */
  omega: number;
  /** alpha at the start of the phase. */
  from: number;
  /** A hop off the ledge, in radii (kick). */
  lift: number;
  /** Sideways wander of the contact point, in radii. */
  dx: number;
  /** A small rock on top of the pose (pointer, scroll): angle and its speed. */
  rock: number;
  rockV: number;
  /** Clacks since the last read (ring-down and settle), for dust or sound-free feedback. */
  knocks: number;
}

const HALF = Math.PI / 2;
const TAU = Math.PI * 2;
/** The spin's first turn rate, its decay time, and where it gives way to the ring-down. */
const SPIN_OMEGA = 27;
const SPIN_TAU = 1.25;
const RING_AT = 10.5;
/** The ring-down: how far it has tipped when it starts, how long it takes, the cap on the wobble. */
const RING_FROM = (76 * Math.PI) / 180;
const RING_TIME = 2.15;
const RING_CAP = 34;
const RESPIN_OMEGA = 15;
const RESPIN_TAU = 0.8;
const SETTLE_AT = 4.2;

export function createShield(): Shield {
  return { phase: "lean", t: 0, alpha: LEAN, phi: 0, rho: 0, omega: 0, from: LEAN, lift: 0, dx: 0, rock: 0, rockV: 0, knocks: 0 };
}

/** A shield lying flat (stills, tests). */
export function flatShield(rho = 0.5): Shield {
  return { ...createShield(), phase: "flat", alpha: 0, rho };
}

function enter(s: Shield, phase: Phase): void {
  s.phase = phase;
  s.t = 0;
  s.from = s.alpha;
}

/** A click: spin it (when it leans) or kick it up (when it lies flat). False while it is busy. */
export function strike(s: Shield): boolean {
  if (s.phase === "lean") {
    enter(s, "flick");
    return true;
  }
  if (s.phase === "flat") {
    enter(s, "kick");
    // It comes up facing the viewer, whatever way it lay.
    s.phi = 0;
    return true;
  }
  return false;
}

/** A nudge while it rests (pointer wind, scroll): it rocks on its edge or rattles on its back. */
export function nudge(s: Shield, push: number): void {
  if (s.phase !== "lean" && s.phase !== "flat") return;
  s.rockV += Math.max(-2.2, Math.min(2.2, push));
}

const ease = (k: number) => k * k * (3 - 2 * k);

/** Advances the shield; false once it is at rest. */
export function stepShield(s: Shield, dt: number): boolean {
  s.t += dt;
  switch (s.phase) {
    case "lean":
    case "flat": {
      // A damped rock about the rest pose.
      const stiff = s.phase === "lean" ? 95 : 260;
      const damp = s.phase === "lean" ? 5.5 : 11;
      s.rockV += (-stiff * s.rock - damp * s.rockV) * dt;
      s.rock += s.rockV * dt;
      if (s.phase === "lean" && s.rock < -0.02) {
        // It cannot lean back through what it rests on: a soft knock.
        s.rock = -0.02;
        if (s.rockV < -0.25) s.knocks++;
        s.rockV = Math.abs(s.rockV) * 0.35;
      }
      if (Math.abs(s.rock) < 0.0015 && Math.abs(s.rockV) < 0.02) {
        s.rock = 0;
        s.rockV = 0;
        return false;
      }
      return true;
    }
    case "flick": {
      // Stood up off its lean and set turning.
      const k = Math.min(1, s.t / 0.28);
      s.alpha = s.from + (HALF - 0.03 - s.from) * ease(k);
      s.omega = SPIN_OMEGA * ease(k);
      s.phi += s.omega * dt;
      if (k >= 1) enter(s, "spin");
      return true;
    }
    case "spin": {
      s.omega = SPIN_OMEGA * Math.exp(-s.t / SPIN_TAU);
      s.phi += s.omega * dt;
      // As it slows it starts to tip: a growing wobble about upright.
      const slow = 1 - s.omega / SPIN_OMEGA;
      s.alpha = HALF - 0.03 - 0.16 * slow * slow;
      s.dx = 0.1 * slow * Math.sin(s.t * 2.1);
      if (s.omega <= RING_AT) enter(s, "ring");
      return true;
    }
    case "ring": {
      const k = Math.min(1, s.t / RING_TIME);
      // It sinks slowly at first, then all at once.
      const sink = Math.pow(1 - k, 0.62);
      const start = Math.min(s.from, RING_FROM + (s.from - RING_FROM) * Math.max(0, 1 - s.t / 0.3));
      s.alpha = start * sink;
      const rate = Math.min(RING_CAP, (RING_AT * Math.sqrt(Math.sin(RING_FROM))) / Math.sqrt(Math.max(0.02, Math.sin(s.alpha))));
      // The last tenth: the rattle dies with the angle.
      const before = Math.floor(s.phi / TAU);
      s.phi += rate * dt;
      if (Math.floor(s.phi / TAU) !== before) s.knocks++;
      s.rho -= rate * Math.cos(s.alpha) * dt;
      s.omega = rate;
      s.dx *= 1 - Math.min(1, dt * 2);
      if (k >= 1) {
        s.alpha = 0;
        s.omega = 0;
        // Keep where the star ended up: fold phi into rho so the flat pose has one angle.
        s.rho = (s.rho + s.phi) % TAU;
        s.phi = 0;
        s.dx = 0;
        enter(s, "flat");
        s.rockV = 0;
        s.rock = 0;
        return false;
      }
      return true;
    }
    case "kick": {
      // One side is stamped: it stands up with a hop, already turning.
      const k = Math.min(1, s.t / 0.34);
      s.alpha = (HALF - 0.04) * ease(k);
      s.lift = 0.5 * Math.sin(Math.PI * Math.min(1, s.t / 0.5));
      s.omega = RESPIN_OMEGA * ease(k);
      s.phi += s.omega * dt;
      s.rho *= 1 - Math.min(1, dt * 9);
      if (k >= 1) enter(s, "respin");
      return true;
    }
    case "respin": {
      s.lift = s.t < 0.16 ? 0.5 * Math.sin(Math.PI * Math.min(1, (s.t + 0.34) / 0.5)) : 0;
      s.omega = RESPIN_OMEGA * Math.exp(-s.t / RESPIN_TAU);
      s.phi += s.omega * dt;
      s.rho *= 1 - Math.min(1, dt * 9);
      s.alpha = HALF - 0.04;
      if (s.omega <= SETTLE_AT) {
        enter(s, "settle");
        // Aim at the next time it faces the viewer.
        s.omega = SETTLE_AT;
      }
      return true;
    }
    case "settle": {
      // It turns to face the viewer and falls back on its lean: two knocks, the second smaller.
      const target = Math.ceil((s.phi - 0.4) / TAU) * TAU;
      const left = target - s.phi;
      s.omega += (left * 34 - s.omega * 9.5) * dt;
      s.phi += s.omega * dt;
      s.rho = 0;
      const k = Math.min(1, s.t / 0.5);
      const fall = k * k;
      const bounce = s.t > 0.5 ? 0.2 * Math.exp(-(s.t - 0.5) / 0.16) * Math.abs(Math.sin((s.t - 0.5) * 11)) : 0;
      const wasBounce = s.t - dt > 0.5 ? Math.sin((s.t - dt - 0.5) * 11) : 1;
      if (s.t > 0.5 && (s.t - dt <= 0.5 || Math.sign(Math.sin((s.t - 0.5) * 11)) !== Math.sign(wasBounce))) s.knocks++;
      s.alpha = s.from + (LEAN - s.from) * fall + bounce;
      if (s.t > 1.25 && Math.abs(left) < 0.01 && Math.abs(s.omega) < 0.05) {
        s.phi = 0;
        s.omega = 0;
        s.alpha = LEAN;
        enter(s, "lean");
        return false;
      }
      return true;
    }
  }
}

/** The pose to draw: the state plus its small rock. */
export function shownPose(s: Shield): Pose {
  if (s.phase === "lean") return { alpha: s.alpha + s.rock, phi: s.phi, rho: s.rho };
  // On its back it rattles: a tiny tilt whose direction follows the rock's sign.
  if (s.phase === "flat") return { alpha: Math.abs(s.rock) * 0.6, phi: s.rock >= 0 ? 0.6 : 0.6 + Math.PI, rho: s.rho - (s.rock >= 0 ? 0.6 : 0.6 + Math.PI) };
  return { alpha: s.alpha, phi: s.phi, rho: s.rho };
}
