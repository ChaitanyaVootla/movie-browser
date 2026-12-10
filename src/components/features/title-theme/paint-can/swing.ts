/**
 * The can's motion: a damped pendulum (the rope) with the can itself lagging a
 * little on its wire handle, plus the paint that slops out at the top of a big
 * swing. Pure; unit-tested.
 */

import type { Rng } from "../kit/rng";

export interface Swing {
  /** Rope angle from plumb, radians (positive = to the right) and its rate. */
  theta: number;
  omega: number;
  /** The can's extra tilt on its handle (it lags the rope), radians, and its rate. */
  phi: number;
  phiV: number;
}

export interface SwingTraits {
  /** Seconds per full small swing. */
  period: number;
  /** Damping ratio of the rope. */
  zeta: number;
}

export const createSwing = (theta = 0): Swing => ({ theta, omega: 0, phi: 0, phiV: 0 });

const TAU = Math.PI * 2;

/** One step (semi-implicit Euler, sub-stepped so a long frame stays stable). */
export function stepSwing(s: Swing, dt: number, traits: SwingTraits): void {
  const w = TAU / traits.period;
  const n = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / n;
  // The handle: a quicker, well damped spring driven by the rope's angular acceleration.
  const wh = w * 3.1;
  for (let i = 0; i < n; i++) {
    const acc = -w * w * Math.sin(s.theta) - 2 * traits.zeta * w * s.omega;
    s.omega += acc * h;
    s.theta += s.omega * h;
    const phiAcc = -wh * wh * s.phi - 2 * 0.3 * wh * s.phiV - 0.55 * acc;
    s.phiV += phiAcc * h;
    s.phi += s.phiV * h;
  }
}

/** The rate at the bottom that carries the rope to `amplitude` (energy, exact for any angle). */
export function rateForAmplitude(amplitude: number, period: number): number {
  const w = TAU / period;
  return w * Math.sqrt(2 * (1 - Math.cos(amplitude)));
}

/** How high the present motion will carry the rope (its amplitude), from its energy. */
export function amplitudeOf(s: Swing, period: number): number {
  const w = TAU / period;
  const e = 1 - Math.cos(s.theta) + (s.omega * s.omega) / (2 * w * w);
  return Math.acos(Math.max(-1, 1 - e));
}

/**
 * Let it go: gives the rope the rate for one swing of `amplitude`, in the way it
 * is already moving (or `dir` when it hangs still). Never slows a bigger swing.
 */
export function release(s: Swing, amplitude: number, period: number, dir: 1 | -1): void {
  if (amplitudeOf(s, period) >= amplitude) return;
  const w = TAU / period;
  // The rate that, from the present angle, reaches `amplitude`.
  const need = w * Math.sqrt(Math.max(0, 2 * (Math.cos(s.theta) - Math.cos(amplitude))));
  const sign = Math.abs(s.omega) > 0.05 ? Math.sign(s.omega) : dir;
  s.omega = sign * need;
}

/** A soft push (a draught, the pointer, the page scrolling): adds rate, capped so it stays a sway. */
export function nudge(s: Swing, rate: number, cap: number): void {
  s.omega = Math.max(-cap, Math.min(cap, s.omega + rate));
}

/** Hanging still enough to stop the loop. */
export function atRest(s: Swing): boolean {
  return Math.abs(s.theta) < 0.0012 && Math.abs(s.omega) < 0.004 && Math.abs(s.phi) < 0.002 && Math.abs(s.phiV) < 0.01;
}

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Seconds lived and to live. */
  age: number;
  life: number;
  /** Radius in px. */
  r: number;
}

/** The slop of paint that leaves the rim at the top of a big swing, flying on the way the can was going. */
export function spill(rng: Rng, count: number, x: number, y: number, dir: 1 | -1, W: number): Drop[] {
  const out: Drop[] = [];
  for (let i = 0; i < count; i++) {
    const k = W / 100;
    out.push({
      x: x + (rng() - 0.5) * W * 0.3,
      y: y + (rng() - 0.5) * W * 0.1,
      vx: dir * (30 + rng() * 110) * k,
      vy: -(50 + rng() * 150) * k,
      age: -i * 0.035, // they leave one after another
      life: 0.7 + rng() * 0.35,
      r: (2.2 + rng() * 2.6) * k,
    });
  }
  return out;
}

/** Moves the drops under gravity; returns how many are still alive. */
export function stepDrops(drops: Drop[], dt: number, gravity: number): number {
  let alive = 0;
  for (const d of drops) {
    d.age += dt;
    if (d.age < 0) {
      alive++;
      continue;
    }
    if (d.age >= d.life) continue;
    d.vy += gravity * dt;
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    alive++;
  }
  return alive;
}

/** A drop's opacity: full, then gone over its last 40%. */
export function dropAlpha(d: Drop): number {
  if (d.age < 0 || d.age >= d.life) return 0;
  const t = d.age / d.life;
  return t < 0.6 ? 1 : 1 - (t - 0.6) / 0.4;
}
