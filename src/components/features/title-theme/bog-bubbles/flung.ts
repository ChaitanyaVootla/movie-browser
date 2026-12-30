/** Pure: what a burst throws about: drops on strings, splats that run down the letters, strands between a letter and the mud, a wisp of warm mist. */
import { between, clamp, type Rng } from "../kit";
import type { Cards, Lumps, Stop, Tone } from "./batch";
import { project, type Camera } from "./layout";

export const WET: Tone = [0.034, 0.03, 0.011];

export interface Drop {
  x: number;
  h: number;
  z: number;
  vx: number;
  vh: number;
  vz: number;
  r: number;
  age: number;
  /** Where the string that still holds it is tied, and for how long; 0 = none. */
  tie: { x: number; h: number; z: number; until: number };
  done: boolean;
}
export interface Splat {
  letter: number;
  u: number;
  v: number;
  r: number;
  age: number;
  dripped: boolean;
}
export const SPLAT_LIFE = 2.6;
/** A strand of mud from a point of a letter down to the mud. */
export interface Strand {
  letter: number;
  u: number;
  v: number;
  x: number;
  w: number;
  /** Tears at this length. */
  most: number;
  torn: number;
  length: number;
}
export interface Mist {
  x: number;
  y: number;
  vx: number;
  size: number;
  age: number;
  life: number;
  seed: number;
  dense: number;
}

const GRAVITY = 1150;

export function throwDrops(out: Drop[], rng: Rng, at: { x: number; h: number; z: number }, n: number, force: number, big: number): void {
  for (let i = 0; i < n && out.length < 60; i++) {
    const a = rng() * Math.PI * 2;
    const s = force * between(rng, 0.35, 1);
    out.push({
      x: at.x, h: at.h, z: at.z, vx: Math.cos(a) * s * 0.55, vz: Math.sin(a) * s * 0.4, vh: s * between(rng, 0.8, 1.5),
      r: big * between(rng, 0.35, 1) ** 1.6 + 0.7, age: -rng() * 0.05, done: false,
      tie: { x: at.x + Math.cos(a) * 4, h: at.h * 0.7, z: at.z, until: rng() < 0.6 ? between(rng, 0.09, 0.2) : 0 },
    });
  }
}

/** Steps the drops. `land` hears where one falls in; `hit` may catch one that crosses the letters' row and returns true if it stuck. */
export function stepDrops(list: Drop[], dt: number, floor: (x: number, z: number) => number, land: (d: Drop) => void, hit: (d: Drop) => boolean, right: number): void {
  for (const d of list) {
    d.age += dt;
    if (d.age < 0) continue;
    const z0 = d.z;
    d.vh -= GRAVITY * dt;
    d.x += d.vx * dt;
    d.h += d.vh * dt;
    d.z += d.vz * dt;
    // Nothing flies over to him.
    if (d.x > right && d.vx > 0) d.vx *= -0.2;
    if (z0 > 0 !== d.z > 0 && hit(d)) d.done = true;
    else if (d.vh < 0 && d.h <= floor(d.x, d.z)) {
      d.done = true;
      land(d);
    }
  }
  sweep(list, (d) => d.done || d.age > 4);
}

export function sweep<T>(list: T[], gone: (t: T) => boolean): void {
  let n = 0;
  for (const t of list) if (!gone(t)) list[n++] = t;
  list.length = n;
}

/** A neck of mud between two points: thick at both ends, thin in the middle, thinner the longer it is. */
function neck(out: Lumps, ax: number, ay: number, bx: number, by: number, thick: number, thin: number, alpha = 1): void {
  const stops: Stop[] = [];
  const n = 9;
  const sag = Math.min(6, Math.abs(bx - ax) * 0.16);
  for (let i = 0; i <= n; i++) {
    const s = i / n;
    const e = (2 * s - 1) ** 4;
    stops.push({ x: ax + (bx - ax) * s, y: ay + (by - ay) * s + sag * 4 * s * (1 - s), w: thin + (thick - thin) * e, tone: WET });
  }
  out.ribbon(stops, 1.8, alpha);
}

export function drawDrops(out: Lumps, cam: Camera, list: readonly Drop[]): void {
  for (const d of list) {
    if (d.age < 0) continue;
    const p = project(cam, d.x, d.h, d.z);
    if (d.age < d.tie.until) {
      const t = project(cam, d.tie.x, Math.max(0, d.tie.h * (1 - d.age * 3)), d.tie.z);
      const k = 1 - d.age / d.tie.until;
      neck(out, t.x, t.y, p.x, p.y, d.r * 0.8 * p.w, Math.max(0.25, d.r * 0.42 * k), 1);
    }
    const speed = Math.hypot(d.vx, d.vh);
    const long = d.r * (1 + Math.min(1.1, speed * 0.0022));
    out.lump(p.x, p.y, d.r * p.w * (d.r / long) ** 0.4, long * p.w, d.vx, -d.vh, WET, 1.9);
  }
}

export function strandsFor(rng: Rng, letter: number, spots: readonly { u: number; v: number }[], from: number): Strand[] {
  return spots.map((s) => ({ letter, u: s.u, v: s.v, x: from + s.u * 0.8 + between(rng, -5, 5), w: between(rng, 2.6, 6.6), most: between(rng, 50, 150), torn: -1, length: 0 }));
}

export function stepStrands(list: Strand[], dt: number, top: (s: Strand) => { x: number; h: number }, drip: (x: number, h: number, r: number) => void): void {
  for (const s of list) {
    const t = top(s);
    s.length = Math.hypot(t.x - s.x, Math.max(0, t.h));
    if (s.torn >= 0) {
      const was = s.torn;
      s.torn += dt;
      if (was < 0.42 && s.torn >= 0.42) drip(t.x, t.h - 9, s.w * 0.55);
    } else if (s.length > s.most) s.torn = 0;
    // Held out long, it runs thin and gives way.
    else if (s.length > 20) s.most -= dt * 45;
  }
  sweep(list, (s) => s.torn > 0.5 || (s.torn < 0 && s.length < 2));
}

export function drawStrands(out: Lumps, cam: Camera, list: readonly Strand[], top: (s: Strand) => { x: number; h: number }): void {
  for (const s of list) {
    const t = top(s);
    if (t.h < 1) continue;
    const a = project(cam, t.x, t.h, 0);
    const b = project(cam, s.x, -1, 3);
    const thin = Math.max(0.3, s.w * 0.62 * (16 / (16 + s.length)));
    const thick = s.w * 1.25;
    if (s.torn < 0) neck(out, a.x, a.y, b.x, b.y, thick, thin);
    else {
      // The upper half snaps back into a hanging drop, the lower one sinks into its own ring.
      const k = Math.exp(-s.torn * 11);
      const hang = 7 + (s.length * 0.5 - 7) * k;
      const [dx, dy] = [(b.x - a.x) / (s.length || 1), (b.y - a.y) / (s.length || 1)];
      const tone = WET;
      out.ribbon([{ x: a.x, y: a.y, w: thick, tone }, { x: a.x + dx * hang * 0.4, y: a.y + dy * hang * 0.4, w: thick * 0.5, tone }, { x: a.x + dx * hang * 0.8, y: a.y + hang * 0.8, w: thick * 0.45, tone }], 1.1);
      out.lump(a.x + dx * hang, a.y + hang * 0.95, s.w * 0.62, s.w * 0.85, 0, 1, tone, 1.3);
      if (k > 0.1) neck(out, b.x - dx * s.length * 0.45 * k, b.y - dy * s.length * 0.45 * k, b.x, b.y, thick, thin);
    }
  }
}

export function stepMist(list: Mist[], dt: number): void {
  for (const m of list) {
    m.age += dt;
    m.y -= dt * (20 - 7 * Math.min(1, m.age / m.life));
    m.x += m.vx * dt;
    m.size += dt * 17;
  }
  sweep(list, (m) => m.age > m.life);
}
export function drawMist(out: Cards, list: readonly Mist[]): void {
  for (const m of list) {
    const k = m.age / m.life;
    const a = m.dense * Math.min(1, m.age * 5) * (1 - k) ** 1.5;
    const [w, h] = [m.size, m.size * 1.15];
    const s = clamp(m.seed, 0, 1);
    out.card([m.x - w, m.y - h, 0, 0], [m.x + w, m.y - h, 1, 0], [m.x - w, m.y + h * 0.7, 0, 1], [m.x + w, m.y + h * 0.7, 1, 1], [s, a, m.age, 0]);
  }
}
