/** The magic, without a page: which candles burn, how high, what goes out, what floats. Lengths in stone units. */
import { clamp, smoothstep, stepSpring, type Rng, type Spring } from "../kit";
import { CANDLES, FLAME, onPage, WICK } from "./layout";

export interface Flame {
  /** Meant to burn. */
  lit: boolean;
  /** How big it is, 1 = its size at rest. */
  size: Spring;
  lean: Spring;
  /** Seconds since it went out (99 = long ago) and how much it had burned by then. */
  out: number;
  /** A passing breath of air. */
  waver: number;
}
export interface Plume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  look: number;
  /** Where in its swing it is, how fast it swings. */
  phase: number;
  rate: number;
  yaw: number;
  pitch: number;
  roll: number;
  spin: number;
  curl: number;
  age: number;
  /** Seconds it stays up; 0 = lies on the stone. */
  life: number;
  shown: number;
  home: { x: number; y: number; roll: number } | null;
}
export interface Rite {
  flames: Flame[];
  plumes: Plume[];
  /** Seconds into the big moment; < 0 = none. */
  t: number;
  /** Seconds since one was last lit or let out. */
  since: number;
  /** Seconds since the hand was last near. */
  alone: number;
}
/** The big moment: they rise, go out at once, and come back in this order. */
export const LEAP = 1.25;
const DARK = 1.15, GAP = 0.36;
const ORDER = [1, 3, 0, 4, 2];
export const RITE = LEAP + DARK + GAP * ORDER.length;
/** Those that burn when nobody is near. */
export const KEPT = [0, 4];
/** Feathers lying at the feet: x, y (page units from the group's middle), roll. */
const LYING = [[-0.56, -0.02, 0.5], [0.62, -0.035, 2.75], [-0.2, -0.115, -0.2]] as const;

export function createRite(rng: Rng): Rite {
  const plumes = LYING.map(([x, y, roll], i): Plume => ({ x, y, vx: 0, vy: 0, size: 0.22 - 0.02 * i, look: i, phase: i * 2, rate: 2.2, yaw: 0.35, pitch: -0.75, roll, spin: 0, curl: 0.5, age: 0, life: 0, shown: 1, home: { x, y, roll } }));
  return { flames: CANDLES.map(() => ({ lit: false, size: { x: 0, v: 0 }, lean: { x: 0, v: 0 }, out: 99, waver: rng() * 0.2 })), plumes, t: -1, since: 9, alone: 99 };
}
export function light(r: Rite, i: number): void {
  const f = r.flames[i];
  if (f.lit) return;
  f.lit = true;
  f.size.v = 7;
  r.since = 0;
}
export function snuff(r: Rite, i: number): void {
  const f = r.flames[i];
  if (!f.lit) return;
  f.lit = false;
  f.out = 0;
  r.since = 0;
}
/** They answer: up, out, dark, feathers, and back. */
export function answer(r: Rite, rng: Rng, many: number, air = 1): void {
  if (r.t >= 0) return;
  r.t = 0;
  r.flames.forEach((_, i) => light(r, i));
  for (const p of r.plumes) if (p.home && p.life === 0) lift(p, rng, (0.5 + rng() * 0.3) * air);
  for (let i = 0; i < many; i++) {
    const x = -0.72 + (1.5 * (i + rng())) / many;
    const p: Plume = { x, y: -0.14 + rng() * 0.08, vx: 0, vy: 0, size: 0.14 + 0.1 * rng(), look: Math.floor(rng() * 4), phase: rng() * 6, rate: 1.7 + rng() * 1.3, yaw: (rng() - 0.5) * 1.4, pitch: (rng() - 0.5) * 1.6, roll: rng() * 6, spin: (rng() - 0.5) * 2, curl: 0.3 + 0.6 * rng(), age: -0.15 - rng() * 1.1, life: 0, shown: 0, home: null };
    lift(p, rng, (0.85 + rng() * 1.05) * air);
    r.plumes.push(p);
  }
}
function lift(p: Plume, rng: Rng, speed: number): void {
  p.life = 3.6 + rng() * 2;
  p.age = Math.min(p.age, p.home ? 0 : p.age);
  p.vy = speed;
  p.vx = (rng() - 0.5) * 0.25;
  p.spin = (rng() - 0.5) * 2.4;
}
/** A breath of air from the hand: flames lean, and what lies loose there stirs. */
export function breathe(r: Rite, x: number, y: number, vx: number, rng: Rng): void {
  r.flames.forEach((f, i) => {
    const c = CANDLES[i], at = onPage(c.x, c.h + WICK + FLAME / 2, c.z, 1), k = clamp(1 - Math.hypot(x - at.x, y - at.y) / 0.45, 0, 1);
    f.lean.v += clamp(vx, -3, 3) * k * 0.09;
  });
  for (const p of r.plumes) if (p.home && p.life === 0 && Math.abs(vx) > 0.5 && Math.hypot(x - p.x, y - p.y) < 0.24) lift(p, rng, 0.3);
}

function stepPlume(p: Plume, dt: number): boolean {
  if (p.life === 0) return false;
  p.age += dt;
  if (p.age < 0) return true;
  p.phase += dt * p.rate;
  const up = p.vy > 0, swing = Math.sin(p.phase);
  // Warm air carries it, then it rocks its way down.
  p.vy += (-0.13 - 0.05 * Math.cos(p.phase * 2) - p.vy) * (1 - Math.exp(-dt * (up ? 0.95 : 2.2)));
  p.vx += (swing * 0.2 - p.vx) * (1 - Math.exp(-dt * 1.8));
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.roll += (p.spin * Math.exp(-p.age * 0.5) + Math.cos(p.phase) * 0.5) * dt;
  // It rocks and shows its flat side more than its edge.
  p.yaw += (Math.sin(p.phase * 0.6 + p.look) * 0.8 - p.yaw) * dt * 1.6;
  p.pitch += (0.35 + Math.cos(p.phase * 0.7) * 0.75 - p.pitch) * dt * 1.6;
  const left = p.life - p.age;
  p.shown = smoothstep(0, 0.25, p.age) * smoothstep(0, 1.1, left) * smoothstep(-0.2, -0.05, p.y);
  if (p.home) {
    p.shown = 1;
    // One that belongs on the stone finds its place again.
    const k = smoothstep(2, 0, left) * (1 - Math.exp(-dt * 4)), turn = Math.atan2(Math.sin(p.home.roll - p.roll), Math.cos(p.home.roll - p.roll));
    p.x += (p.home.x - p.x) * k;
    p.y = Math.max(p.home.y, p.y + (p.home.y - p.y) * k);
    p.roll += turn * k;
    p.yaw += (0.35 - p.yaw) * k;
    p.pitch += (-0.75 - p.pitch) * k;
    if (left <= -0.6) Object.assign(p, p.home, { yaw: 0.35, pitch: -0.75, life: 0, vx: 0, vy: 0, spin: 0 });
  }
  return true;
}

/** One step. `reach`: how near the hand is to each candle, 0..1. True while it must be drawn every frame. */
export function stepRite(r: Rite, dt: number, reach: readonly number[], keep: readonly number[], rng: Rng): boolean {
  r.since += dt;
  const near = Math.max(0, ...reach);
  r.alone = near > 0 ? 0 : r.alone + dt;
  let wild = 0;
  if (r.t >= 0) {
    const was = r.t;
    r.t += dt;
    wild = smoothstep(0, 0.3, r.t) * (1 - smoothstep(LEAP - 0.05, LEAP, r.t));
    if (was < LEAP && r.t >= LEAP) r.flames.forEach((_, i) => snuff(r, i));
    ORDER.forEach((c, k) => {
      const at = LEAP + DARK + k * GAP;
      if (was < at && r.t >= at) light(r, c);
    });
    if (r.t > RITE + 0.4) {
      r.t = -1;
      r.alone = 0;
    }
  } else {
    // One at a time, the nearest first.
    const next = reach.map((k, i) => ({ k, i })).filter(({ k, i }) => k > 0 && !r.flames[i].lit).sort((a, b) => b.k - a.k)[0];
    const owed = keep.filter((i) => !r.flames[i].lit);
    if (next && r.since > 0.2) light(r, next.i);
    else if (owed.length && r.since > 0.45) light(r, owed[0]);
    else if (r.alone > 6 && r.since > 0.9) {
      const spare = r.flames.map((_, i) => i).filter((i) => r.flames[i].lit && !keep.includes(i));
      if (spare.length) snuff(r, spare[Math.floor(rng() * spare.length)]);
    }
  }
  let busy = r.t >= 0;
  r.flames.forEach((f, i) => {
    const tall = f.lit ? 1 + wild * (2 + 0.5 * Math.sin(r.t * 11 + i * 2.3) + 0.35 * Math.sin(r.t * 23 + i)) : 0;
    stepSpring(f.size, tall, dt, f.lit ? (wild > 0 ? 5 : 2.6) : 9, f.lit ? 0.5 : 1);
    if (f.size.x < 0) f.size = { x: 0, v: 0 };
    f.waver = Math.max(0, f.waver - dt);
    const breath = f.waver > 0 ? 0.05 * Math.sin(f.waver * 9 + i) * smoothstep(0, 0.5, f.waver) : 0;
    stepSpring(f.lean, breath, dt, 2.4, 0.35);
    f.out += dt;
    if (Math.abs(f.size.v) > 0.05 || Math.abs(f.lean.v) > 0.03 || f.out < 4.2 || f.waver > 0) busy = true;
  });
  for (const p of r.plumes) if (stepPlume(p, dt)) busy = true;
  if (r.plumes.length > LYING.length) r.plumes = r.plumes.filter((p) => p.home || p.age < p.life);
  return busy;
}
/** A draught finds one or two flames. */
export function draught(r: Rite, rng: Rng): void {
  for (const f of r.flames) if (f.lit && rng() < 0.55) f.waver = 0.7 + rng() * 0.9;
}
/** The picture for no motion: all five burning, the feathers where they lie and three in the air. */
export function settled(r: Rite): void {
  for (const f of r.flames) Object.assign(f, { lit: true, size: { x: 1, v: 0 }, lean: { x: 0, v: 0 }, out: 99, waver: 0 });
  if (r.plumes.length === LYING.length)
    for (const [x, y, roll, look] of [[-0.42, 0.86, 0.5, 1], [0.36, 0.98, -0.7, 2], [0.56, 0.74, 2.5, 0]]) r.plumes.push({ ...r.plumes[0], x, y, roll, look, yaw: 0.4, pitch: 0.3, size: 0.15, home: null, life: 9, shown: 1 });
}
