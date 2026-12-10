/**
 * One flight from a perch to another, as a pure function of time: the path
 * (one arc, up and over) and the body's pose along it. The order is the real
 * one: the LEGS start it (a crouch, then the jump with the wings already up),
 * deep beats on the climb with the hand folding on each upstroke, a short
 * glide, then the flare (body upright, tail fanned, wings braking, feet out),
 * touch down, the legs give, the wings fold and the tail flicks once.
 */

import type { RavenPose } from "./draw";

export interface Pt {
  x: number;
  y: number;
}

export interface FlightPlan {
  from: Pt;
  to: Pt;
  c1: Pt;
  c2: Pt;
  /** Facing during the flight: 1 = right. */
  dir: 1 | -1;
  /** ms */
  t0: number;
  crouchMs: number;
  airMs: number;
  settleMs: number;
  /** Wing beats per second. */
  beat: number;
}

export type FlightPhase = "crouch" | "air" | "settle" | "done";

export interface FlightFrame {
  phase: FlightPhase;
  /** The feet point (layer px). */
  x: number;
  y: number;
  /** Everything but the head, which the caller owns. */
  pose: Omit<RavenPose, "head" | "blink" | "ruffle">;
  /** Where the head wants to look, in the bird's frame. */
  lookPitch: number;
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 below a, 1 above b, smooth between. */
const ramp = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/**
 * Plans the arc. `unit` = one body length in px; `top` = the highest y the
 * FEET may reach (the wings need room above it). `rand` in 0..1.
 */
export function planFlight(from: Pt, to: Pt, unit: number, top: number, now: number, rand = 0.5): FlightPlan {
  const dx = to.x - from.x;
  const dist = Math.hypot(dx, to.y - from.y);
  const dir: 1 | -1 = dx >= 0 ? 1 : -1;
  const want = clamp(1.1 * unit + 0.32 * Math.abs(dx), 1.5 * unit, 2.7 * unit) * (0.92 + 0.16 * rand);
  const room = Math.min(from.y, to.y) - top;
  const rise = Math.max(0.7 * unit, Math.min(want, room));
  return {
    from,
    to,
    // Up first (a jump), then over; it comes down onto the letter from above.
    c1: { x: from.x + dx * 0.08, y: from.y - rise * 1.45 },
    c2: { x: to.x - dx * 0.34, y: to.y - rise * 1.25 },
    dir,
    t0: now,
    // Heavy and slow: a big bird hauling itself up.
    crouchMs: 340,
    airMs: clamp(1150 + dist * 1.9, 1500, 2300),
    settleMs: 720,
    beat: 2.6,
  };
}

export function flightDuration(p: FlightPlan): number {
  return p.crouchMs + p.airMs + p.settleMs;
}

function bezier(p: FlightPlan, s: number): Pt {
  const m = 1 - s;
  const a = m * m * m;
  const b = 3 * m * m * s;
  const c = 3 * m * s * s;
  const d = s * s * s;
  return { x: a * p.from.x + b * p.c1.x + c * p.c2.x + d * p.to.x, y: a * p.from.y + b * p.c1.y + c * p.c2.y + d * p.to.y };
}

/** The bird at `now`. */
export function flightFrame(p: FlightPlan, now: number): FlightFrame {
  const t = now - p.t0;
  if (t < p.crouchMs) {
    const w = ramp(0, 1, t / p.crouchMs);
    return {
      phase: "crouch",
      x: p.from.x,
      y: p.from.y,
      lookPitch: 0.25 * w,
      pose: {
        bodyAngle: lerp(0.44, 0.3, w),
        crouch: 0.9 * w,
        neck: 0.3 * w,
        // The wings come off the back and up before the feet leave.
        wing: 0.34 * w * w,
        flap: 1.0,
        fold: 0.9,
        tailFan: 0.2 * w,
        tailAngle: 0.25,
        legs: 0,
      },
    };
  }
  const ta = t - p.crouchMs;
  if (ta < p.airMs) {
    const u = ta / p.airMs;
    // Quick away, a long slow arrival.
    const s = u < 0.25 ? 4 * u * u : 0.25 + 0.75 * (1 - Math.pow(1 - (u - 0.25) / 0.75, 2));
    const pos = bezier(p, clamp(s, 0, 1));
    const ahead = bezier(p, clamp(s + 0.02, 0, 1));
    const climb = clamp(Math.atan2(pos.y - ahead.y, Math.abs(ahead.x - pos.x) + 1e-3), -1, 1);
    const flare = ramp(0.8, 0.97, u);
    const gliding = ramp(0.6, 0.72, u) * (1 - flare);
    // Beats: big at the jump, easing into the glide; two short braking beats in the flare.
    const theta = (ta / 1000) * p.beat * Math.PI * 2;
    const amp = lerp(1.2, 0.85, ramp(0, 0.6, u)) * (1 - gliding) * (1 - flare) + 0.42 * flare;
    const centre = lerp(0.12, 0.3, gliding) + 0.5 * flare;
    const flap = centre + amp * Math.cos(theta);
    const rising = Math.max(0, -Math.sin(theta - 0.3));
    const launch = ramp(0, 0.1, u);
    return {
      phase: "air",
      x: pos.x,
      y: pos.y - Math.sin(theta) * 3 * (1 - gliding) * (1 - flare),
      lookPitch: clamp(climb * 0.5 - 0.35 * flare - 0.2 * gliding, -0.55, 0.45),
      pose: {
        bodyAngle: lerp(lerp(0.55, 0.12, ramp(0, 0.3, u)) + 0.3 * Math.max(0, climb) * (1 - flare), 1.02, flare),
        crouch: 0,
        neck: lerp(0.3, 1, ramp(0, 0.2, u)) * (1 - 0.75 * flare),
        wing: lerp(0.34, 1, launch),
        flap,
        fold: rising * 0.85 * (1 - gliding) * (1 - 0.6 * flare) + (1 - launch) * 0.6,
        tailFan: 0.25 + 0.2 * gliding + 0.75 * flare,
        tailAngle: lerp(0.05, -0.45, flare),
        legs: ramp(0, 0.16, u) * (1 - ramp(0.74, 0.9, u)) - ramp(0.78, 0.92, u) * (1 - ramp(0.94, 1, u)),
      },
    };
  }
  const v = clamp((ta - p.airMs) / p.settleMs, 0, 1);
  const give = Math.exp(-4.2 * v) * Math.cos(v * 5.2);
  return {
    phase: v >= 1 ? "done" : "settle",
    x: p.to.x,
    y: p.to.y,
    lookPitch: -0.2 * (1 - v),
    pose: {
      bodyAngle: lerp(1.02, 0.44, ramp(0, 0.55, v)),
      crouch: clamp(0.75 * give, 0, 1),
      neck: 0.2 * (1 - v),
      wing: 1 - ramp(0.08, 0.6, v),
      flap: lerp(0.9, 0.5, v),
      fold: ramp(0, 0.5, v),
      tailFan: 1 - ramp(0.1, 0.7, v),
      // One flick as everything comes to rest.
      tailAngle: lerp(-0.45, 0.25, ramp(0, 0.5, v)) + 0.3 * Math.sin(Math.PI * ramp(0.55, 0.95, v)),
      legs: 0,
    },
  };
}
