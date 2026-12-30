/** The lamps on the water: how one drifts, rocks, touches another and parts from it. Pure; places in `lake.ts`'s x and w. */
import { between, clamp, stepSpring, type Rng, type Spring } from "../kit";
import { KINDS } from "./dish";
import { createFlame, type Flame } from "./flame";
import { dimAt, nearest, outOfBoats, type Lake, type Station } from "./lake";
import type { Heave } from "./waves";

export interface Lamp {
  id: number;
  kind: number;
  /** Its radius against the others', about 1. */
  size: number;
  x: number;
  w: number;
  /** Screen px a second, sideways and (as seen from above) towards the viewer. */
  vx: number;
  vq: number;
  /** Over the water, px of the near line; and how fast. */
  h: number;
  vh: number;
  yaw: number;
  spin: number;
  roll: Spring;
  pitch: Spring;
  flame: Flame;
  home: Station;
  drift: number;
  mode: "float" | "held" | "fall" | "rise" | "sink";
  /** Seconds until its flame is lit (null = nothing planned). */
  lightIn: number | null;
  /** One of the many that only stay for the calm. */
  guest: boolean;
  leaving: boolean;
  /** When its flame was last put out. */
  outAt: number;
  age: number;
  /** How much of its light the text allows; where that goes, and seconds until it is looked up again. */
  dim: number;
  dimTo: number;
  dimIn: number;
}

let ids = 0;
export function createLamp(rng: Rng, at: Station, burning: boolean, kind = Math.floor(rng() * KINDS)): Lamp {
  return {
    id: ++ids, kind, size: between(rng, 0.9, 1.08), x: at.x, w: at.w, vx: 0, vq: 0, h: 0, vh: 0,
    yaw: rng() * Math.PI * 2, spin: between(rng, 0.035, 0.11) * (rng() < 0.5 ? -1 : 1),
    roll: { x: 0, v: 0 }, pitch: { x: 0, v: 0 }, flame: createFlame(rng() * 10, burning),
    home: { ...at }, drift: rng() * 100, mode: "float", lightIn: null, guest: false, leaving: false, outAt: 0, age: 0, dim: 1, dimTo: 1, dimIn: 0,
  };
}

/** Radius on the screen. */
export const radiusOf = (l: Lake, a: Lamp): number => l.unit * a.size * a.w;
/** Its place in px that are the same length sideways and away from the viewer, at its own distance. */
export const depthOf = (l: Lake, w: number): number => l.focal * Math.log(w);
export const worldOf = (l: Lake, x: number, w: number): { x: number; z: number } => ({ x: (x - l.cx) / w, z: l.focal / w });

/** One step of its way over the water. `pace` > 1 when it has somewhere to be. */
export function driftLamp(l: Lake, a: Lamp, time: number, dt: number, pace: number): void {
  const calm = Math.sqrt(a.w);
  const roam = l.unit * a.w * (a.guest ? 0.06 : 0.42);
  const [tx, tq] = [
    a.home.x + roam * Math.sin(time * 0.071 + a.drift) + roam * 0.5 * Math.sin(time * 0.163 + a.drift * 2.3),
    depthOf(l, a.home.w) + roam * 0.7 * Math.cos(time * 0.059 + a.drift * 1.7),
  ];
  const [dx, dq] = [tx - a.x, tq - depthOf(l, a.w)];
  const far = Math.hypot(dx, dq) || 1;
  const go = Math.min(far * 0.3, 15 * calm * pace);
  const pull = 1 - Math.exp(-dt * (pace > 1 ? 1.1 : 0.62));
  a.vx += ((dx / far) * go - a.vx) * pull;
  a.vq += ((dq / far) * go - a.vq) * pull;
  a.x += a.vx * dt;
  const out = outOfBoats(l, a.x, a.w);
  if (out) {
    a.x += out * Math.min(1, dt * 5);
    if (a.vx * out < 0) a.vx *= 0.8;
  }
  a.w = clamp(a.w * Math.exp((a.vq * dt) / l.focal), 0.02, nearest(l));
  // The water turns it a little; a push turns it more and that wears off.
  const slow = 0.07 * Math.sin(time * 0.11 + a.drift);
  a.spin += (slow - a.spin) * (1 - Math.exp(-dt * 0.35));
  a.yaw += a.spin * dt;
}

/** It lies on the water: leans with it, a little late and a little too far. */
export function rockLamp(a: Lamp, water: Heave, dt: number, gain = 1.7): void {
  stepSpring(a.roll, clamp(-water.sx * gain + a.vx * 0.0006, -0.42, 0.42), dt, 1.15, 0.2);
  stepSpring(a.pitch, clamp(water.sz * gain, -0.36, 0.36), dt, 1.25, 0.22);
}

/** Up out of the water, down onto it, or under. Returns how hard it struck the water (px a second), 0 otherwise. */
export function heightStep(l: Lake, a: Lamp, up: number, dt: number): number {
  const U = l.unit;
  if (a.mode === "fall") {
    a.vh -= U * 30 * dt;
    a.h += a.vh * dt;
    if (a.h > up) return 0;
    const speed = -a.vh;
    a.mode = "float";
    a.vh = -Math.min(speed * 0.35, U * 1.7);
    a.h = up;
    return speed;
  }
  const to = a.mode === "sink" ? -U * 1.1 : up;
  if (a.mode === "sink") a.vh += ((to - a.h) * 2.2 - a.vh * 2.4) * dt;
  // It swims: a push down comes back up, two or three times.
  else a.vh += ((to - a.h) * 62 - a.vh * 4.6) * dt;
  a.h += a.vh * dt;
  if (a.mode === "rise" && a.h > up - U * 0.04) a.mode = "float";
  return 0;
}

/** Lamps that touch push each other off, softly: wax on wet wax. Calls `met` for every pair that touches. */
export function touch(l: Lake, lamps: readonly Lamp[], met: (a: Lamp, b: Lamp, speed: number) => void): void {
  for (let i = 0; i < lamps.length; i++) {
    const a = lamps[i];
    if (a.mode === "held" || a.mode === "sink" || a.h > l.unit * 0.5) continue;
    for (let j = i + 1; j < lamps.length; j++) {
      const b = lamps[j];
      if (b.mode === "held" || b.mode === "sink" || b.h > l.unit * 0.5) continue;
      if (a.guest && b.guest) continue;
      const w = (a.w + b.w) / 2;
      const reach = l.unit * w * (a.size + b.size) * 1.0;
      const dx = b.x - a.x;
      if (Math.abs(dx) > reach) continue;
      const dq = l.focal * Math.log(b.w / a.w);
      const d = Math.hypot(dx, dq) || 1;
      if (d >= reach) continue;
      const [nx, nq] = [dx / d, dq / d];
      const half = (reach - d) * 0.5 * 0.35;
      const closing = (a.vx - b.vx) * nx + (a.vq - b.vq) * nq;
      a.x -= nx * half;
      b.x += nx * half;
      a.w *= Math.exp((-nq * half) / l.focal);
      b.w *= Math.exp((nq * half) / l.focal);
      if (closing > 0) {
        const hit = closing * 0.62;
        a.vx -= nx * hit;
        a.vq -= nq * hit;
        b.vx += nx * hit;
        b.vq += nq * hit;
        const side = (a.vx - b.vx) * -nq + (a.vq - b.vq) * nx;
        a.spin -= (side / (reach + 1)) * 0.5;
        b.spin -= (side / (reach + 1)) * 0.5;
        a.roll.v += nx * Math.min(0.9, closing * 0.03);
        b.roll.v -= nx * Math.min(0.9, closing * 0.03);
      }
      met(a, b, Math.max(0, closing));
    }
  }
}

export function dimLamp(l: Lake, a: Lamp, dt: number): void {
  if ((a.dimIn -= dt) <= 0) {
    a.dimIn = 0.1;
    a.dimTo = Math.max(a.mode === "held" ? 0.4 : 0, dimAt(l, a.x, a.w));
  }
  a.dim += (a.dimTo - a.dim) * (1 - Math.exp(-dt * 3));
}
