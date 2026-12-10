/**
 * The moth's flight between two letters, as pure functions of time: a shiver
 * to warm its wings (hawkmoths do, before they fly), a lift off the letter, a
 * wavering arc, a hover, and a landing with the wings still wide; they fold
 * afterwards, slowly (`run-hawkmoth.ts`).
 */

import { clamp, lerp, smoothstep, type Point } from "../kit/geometry";

export interface FlightPlan {
  from: Point;
  to: Point;
  /** The arc's control point. */
  via: Point;
  t0: number;
  shiverMs: number;
  airMs: number;
  /** Sideways waver: amplitude (px) and phase. */
  waver: number;
  phase: number;
}

export interface FlightFrame {
  x: number;
  y: number;
  /** Radians, 0 = head up. */
  heading: number;
  /** 0..1: how far the wings are spread. */
  open: number;
  /** Wingbeat: -1..1 while beating, and how blurred (0 = still wings). */
  beat: number;
  blur: number;
  /** 0..1: how far off the wall it is (its shadow parts from it). */
  lift: number;
  phase: "shiver" | "air" | "done";
}

/** Plans a flight. `top` is the highest the body may go; `rnd` and `rnd2` in 0..1 vary it. */
export function planFlight(from: Point, to: Point, U: number, top: number, t0: number, rnd: number, rnd2: number): FlightPlan {
  const dist = Math.hypot(to.x - from.x, to.y - from.y);
  const rise = clamp(U * (1.3 + rnd * 0.9) + dist * 0.12, U * 1.2, U * 3.2);
  const viaY = Math.max(top, Math.min(from.y, to.y) - rise);
  return {
    from,
    to,
    via: { x: lerp(from.x, to.x, 0.4 + rnd2 * 0.2), y: viaY },
    t0,
    shiverMs: 620,
    airMs: clamp(1500 + dist * 1.6, 1500, 2700),
    waver: U * (0.1 + rnd * 0.08),
    phase: rnd2 * 6.28,
  };
}

/** Where the flight is at `now`. */
export function flightAt(plan: FlightPlan, now: number): FlightFrame {
  const t = now - plan.t0;
  if (t < plan.shiverMs) {
    const k = t / plan.shiverMs;
    // Wings half out, trembling; it rocks a hair on its feet.
    return {
      x: plan.from.x + Math.sin(t * 0.16) * 0.6 * k,
      y: plan.from.y,
      heading: 0,
      open: 0.16 + 0.26 * smoothstep(0, 0.6, k),
      beat: Math.sin(t * 0.19) * (0.25 + 0.5 * k),
      blur: 0.35 + 0.4 * k,
      lift: 0,
      phase: "shiver",
    };
  }
  const a = (t - plan.shiverMs) / plan.airMs;
  if (a >= 1) return { x: plan.to.x, y: plan.to.y, heading: 0, open: 0.9, beat: 0, blur: 0, lift: 0, phase: "done" };
  // Slow off the letter, quick across, slow onto the next.
  const s = a * a * (3 - 2 * a);
  const u = 1 - s;
  const env = Math.sin(Math.PI * a);
  const wx = Math.sin(plan.phase + a * 11) * plan.waver * env;
  const wy = Math.cos(plan.phase * 1.7 + a * 14) * plan.waver * 0.6 * env;
  const x = u * u * plan.from.x + 2 * u * s * plan.via.x + s * s * plan.to.x + wx;
  const y = u * u * plan.from.y + 2 * u * s * plan.via.y + s * s * plan.to.y + wy;
  const dx = 2 * u * (plan.via.x - plan.from.x) + 2 * s * (plan.to.x - plan.via.x);
  const dy = 2 * u * (plan.via.y - plan.from.y) + 2 * s * (plan.to.y - plan.via.y);
  // It keeps its head up the wall and only leans into the turn.
  const lean = clamp(Math.atan2(dx, -dy), -1.2, 1.2) * 0.55 * env;
  return {
    x,
    y,
    heading: lean,
    open: 0.92,
    beat: Math.sin(t * 0.21),
    blur: lerp(1, 0.55, smoothstep(0.8, 1, a)),
    lift: smoothstep(0, 0.2, a) * (1 - smoothstep(0.82, 1, a)),
    phase: "air",
  };
}
