/** Pure: one bubble's life. It swells under a skin that gets thin, quivers, tears open from one point and falls in. */
import { clamp, lerp, smoothstep, stepSpring, type Rng, type Spring } from "../kit";

export interface Bubble {
  x: number;
  z: number;
  /** How far across it gets (half), and how high for that. */
  most: number;
  full: number;
  /** Seconds it takes to swell. Ignored while a hand holds it. */
  grow: number;
  held: boolean;
  /** A lump of mud thrown up after a burst: never thins, never tears. */
  lump: boolean;
  /** The seat of a dome that stands a while before it bursts, -1 for one that comes and goes. */
  seat: number;
  /** Until when it stands, in the play's time; and whether it stands now. */
  until: number;
  rests: boolean;
  /** Never lower than this: it was that high when a hand took it. */
  least: number;
  seed: number;
  age: number;
  /** 0..1, how ripe it is. */
  ripe: number;
  /** Seconds since it tore, -1 before. */
  torn: number;
  /** Now: half width, height, thinness of the skin, how far the hole has opened (radians from its point). */
  r: number;
  h: number;
  thin: number;
  hole: number;
  /** Where it tears: a direction in the dome, x, up, towards the viewer. */
  at: [number, number, number];
  /** How far its crown leans along x and z, and its trembling. */
  leanX: Spring;
  leanZ: Spring;
  shake: Spring;
  gone: boolean;
}

export function newBubble(rng: Rng, o: { x: number; z: number; most: number; seat?: number; until?: number; grow?: number; held?: boolean; lump?: boolean; full?: number }): Bubble {
  // The tear shows best on the side one sees: up and a little towards the viewer.
  const a = (rng() - 0.5) * 2.2;
  const up = 0.55 + rng() * 0.4;
  const flat = Math.sqrt(1 - up * up);
  return {
    x: o.x, z: o.z, most: o.most, seat: o.seat ?? -1, until: o.until ?? 0, rests: false, least: 0,
    // The larger, the flatter: a skin that wide sags.
    full: o.full ?? 0.9 - Math.min(o.most, 90) * 0.003 + rng() * 0.06,
    grow: o.grow ?? 1.1 + o.most * 0.026 + rng() * 0.9,
    held: o.held ?? false,
    lump: o.lump ?? false,
    seed: rng(),
    age: 0, ripe: 0, torn: -1, r: o.most * 0.3, h: 0, thin: 0, hole: 0,
    at: [Math.sin(a) * flat, up, Math.cos(a) * flat],
    leanX: { x: 0, v: 0 }, leanZ: { x: 0, v: 0 }, shake: { x: 0, v: 0 },
    gone: false,
  };
}

export const tearTime = (most: number): number => 0.13 + Math.min(most, 160) * 0.0011;
const FALL = 0.2;
const LUMP = 0.62;

/** A hand held this long gives a bubble this share of its room. */
export const heldSize = (seconds: number): number => 0.22 + 0.78 * (1 - Math.exp(-seconds / 1.35));

/** A dome that stands is this ripe. */
export const STANDS = 0.8;
const wideOf = (most: number, ripe: number): number => most * lerp(0.34, 1, 1 - (1 - ripe) ** 1.6);

/** A hand takes a dome that is there: it goes on growing from what it is. */
export function takeOver(b: Bubble, room: number): void {
  const r = b.r;
  b.most = Math.max(r * 1.15, Math.min(r * 1.6, room));
  b.age = 0.45;
  while (b.age < 5 && wideOf(b.most, heldSize(b.age)) < r) b.age += 0.03;
  [b.least, b.held, b.rests, b.until] = [b.h, true, false, 0];
}

export function tear(b: Bubble): void {
  if (b.torn >= 0 || b.lump) return;
  b.torn = 0;
  b.held = false;
}

/** Steps it; returns true when it is ripe and wants to tear. */
export function stepBubble(b: Bubble, dt: number, lean: { x: number; z: number } | null, now = 1e9): boolean {
  b.age += dt;
  if (b.lump) {
    const t = b.age / LUMP;
    const up = Math.sin(Math.PI * Math.min(1, t)) ** 0.8;
    b.r = b.most * (0.75 + 0.35 * smoothstep(0.45, 1, t));
    b.h = b.most * b.full * up;
    b.gone = t >= 1;
    return false;
  }
  if (b.torn < 0) {
    b.rests = !b.held && b.ripe >= STANDS && now < b.until;
    if (b.held) b.ripe = heldSize(b.age);
    else if (b.rests) b.ripe = STANDS;
    // It comes in shoves, not evenly.
    else b.ripe = Math.min(1, b.ripe + (dt / b.grow) * (0.65 + 0.7 * Math.sin(b.age * 5.3 + b.seed * 40) ** 2));
    const p = b.ripe;
    const open = b.held ? smoothstep(0, 0.45, b.age) : 1;
    b.r = wideOf(b.most, p) * lerp(0.5, 1, open);
    b.h = Math.max(b.least, b.r * b.full * smoothstep(-0.12, 0.86, p) * open);
    b.thin = smoothstep(0.34, 0.98, p) * clamp(b.most / 26, 0.5, 1);
    // The skin trembles more the thinner it is.
    if (!b.rests) b.shake.v += Math.sin(b.age * 31 + b.seed * 9) * dt * (2 + 9 * b.thin ** 3);
  } else {
    b.torn += dt;
    const t = tearTime(b.most);
    b.hole = Math.PI * 0.86 * Math.min(1, b.torn / t) ** 0.8;
    const fall = clamp((b.torn - t * 0.4) / FALL, 0, 1);
    b.h = Math.max(0, b.r * b.full * (1 - fall * fall) * smoothstep(-0.12, 0.86, b.ripe));
    b.gone = b.torn > t * 0.4 + FALL;
  }
  stepSpring(b.leanX, lean ? lean.x : 0, dt, 1.7, 0.42);
  stepSpring(b.leanZ, lean ? lean.z : 0, dt, 1.7, 0.42);
  stepSpring(b.shake, 0, dt, 5.2, 0.16);
  b.shake.x = clamp(b.shake.x, -0.09, 0.09);
  return !b.held && b.torn < 0 && b.ripe >= 1;
}

/** It stands and nothing about it moves. */
export const isStill = (b: Bubble): boolean =>
  b.rests && Math.abs(b.leanX.x) + Math.abs(b.leanZ.x) + Math.abs(b.shake.x) < 0.004 && Math.abs(b.leanX.v) + Math.abs(b.leanZ.v) + Math.abs(b.shake.v) < 0.02;

/** How high the dome's skin is over a spot, 0 beside it. */
export function domeAt(b: Bubble, x: number, z: number): number {
  if (b.h < 0.5) return 0;
  const d = Math.hypot(x - b.x, z - b.z);
  if (d >= b.r) return 0;
  const R = (b.r * b.r + b.h * b.h) / (2 * b.h);
  return Math.max(0, Math.sqrt(Math.max(0, R * R - d * d)) - (R - b.h));
}
