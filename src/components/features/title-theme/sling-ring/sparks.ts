/**
 * The sparks: a fixed pool (struct of arrays, no allocation per frame). Each
 * spark flies with drag and a little gravity, so its path curves, and cools
 * from white-yellow through orange to nothing over its life. Pure; the
 * drawing reads the pool and buckets sparks by heat (one stroke per bucket).
 */

import type { Rng } from "../kit/rng";
import { wobble, type Portal, type PortalLook } from "./portal";

export interface SparkPool {
  cap: number;
  n: number;
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  age: Float32Array;
  life: Float32Array;
  /** Width factor (a trail spark is finer). */
  size: Float32Array;
}

export function createPool(cap = 420): SparkPool {
  const f = () => new Float32Array(cap);
  return { cap, n: 0, x: f(), y: f(), vx: f(), vy: f(), age: f(), life: f(), size: f() };
}

/** Adds a spark (dropped when the pool is full). */
export function emit(pool: SparkPool, x: number, y: number, vx: number, vy: number, life: number, size = 1): boolean {
  if (pool.n >= pool.cap) return false;
  const i = pool.n++;
  pool.x[i] = x;
  pool.y[i] = y;
  pool.vx[i] = vx;
  pool.vy[i] = vy;
  pool.age[i] = 0;
  pool.life[i] = Math.max(0.05, life);
  pool.size[i] = size;
  return true;
}

export interface Air {
  /** Velocity decay per second. */
  drag: number;
  /** px/s². */
  gravity: number;
  /** Sparks above this line burn out fast (the navbar). */
  ceiling: number;
}

/** Ages and moves every spark; removes the burnt-out ones (swap-remove). */
export function stepPool(pool: SparkPool, dt: number, air: Air): void {
  const k = Math.exp(-air.drag * dt);
  let i = 0;
  while (i < pool.n) {
    let age = pool.age[i] + dt;
    if (pool.y[i] < air.ceiling + 18) age += dt * 4;
    if (age >= pool.life[i]) {
      const last = --pool.n;
      pool.x[i] = pool.x[last];
      pool.y[i] = pool.y[last];
      pool.vx[i] = pool.vx[last];
      pool.vy[i] = pool.vy[last];
      pool.age[i] = pool.age[last];
      pool.life[i] = pool.life[last];
      pool.size[i] = pool.size[last];
      continue;
    }
    pool.age[i] = age;
    pool.vx[i] *= k;
    pool.vy[i] = pool.vy[i] * k + air.gravity * dt;
    pool.x[i] += pool.vx[i] * dt;
    pool.y[i] += pool.vy[i] * dt;
    i++;
  }
}

/** The heat bucket (0 = white-yellow .. 3 = dying red) for a spark's age share. */
export function heatBucket(share: number): number {
  return share < 0.18 ? 0 : share < 0.45 ? 1 : share < 0.75 ? 2 : 3;
}

/** A point on the ring at angle θ (with its wavering edge). */
export function ringPoint(p: Portal, look: PortalLook, theta: number, t: number): { x: number; y: number } {
  const r = look.radius * wobble(theta, t, p.a0);
  return { x: p.x + Math.cos(theta) * r, y: p.y + Math.sin(theta) * r };
}

/**
 * Sheds sparks off the ring along the tangent, in the direction it turns.
 * `rate` is sparks per second at full shed; returns how many were emitted.
 * During the arc they come off its running tip.
 */
export function shedRing(pool: SparkPool, p: Portal, look: PortalLook, t: number, dt: number, rate: number, rng: Rng): number {
  if (look.shed <= 0 || look.radius < 1) return 0;
  const want = rate * look.shed * dt;
  let count = Math.floor(want) + (rng() < want - Math.floor(want) ? 1 : 0);
  let made = 0;
  const scale = Math.max(30, look.radius);
  while (count-- > 0) {
    const theta = look.sweep < Math.PI * 2 - 1e-3 ? p.a0 + p.spin * look.sweep - p.spin * rng() * 0.35 : rng() * Math.PI * 2;
    const at = ringPoint(p, look, theta, t);
    const tx = -Math.sin(theta) * p.spin;
    const ty = Math.cos(theta) * p.spin;
    const speed = scale * (1.6 + rng() * 2.6);
    const out = 0.1 + rng() * 0.35;
    const vx = (tx + Math.cos(theta) * out) * speed + (rng() - 0.5) * 30;
    const vy = (ty + Math.sin(theta) * out) * speed + (rng() - 0.5) * 30;
    if (emit(pool, at.x, at.y, vx, vy, 0.3 + rng() * 0.55, 0.8 + rng() * 0.5)) made++;
  }
  return made;
}

/** A burst where the pointer struck the ring's edge: flung along the tangent and the pointer's way. */
export function burst(pool: SparkPool, x: number, y: number, tx: number, ty: number, pvx: number, pvy: number, n: number, rng: Rng): void {
  for (let k = 0; k < n; k++) {
    const spread = (rng() - 0.5) * 1.1;
    const c = Math.cos(spread);
    const s = Math.sin(spread);
    const dx = tx * c - ty * s;
    const dy = tx * s + ty * c;
    const speed = 160 + rng() * 300;
    emit(pool, x, y, dx * speed + pvx * 0.25, dy * speed + pvy * 0.25, 0.3 + rng() * 0.55, 0.9 + rng() * 0.6);
  }
}

/** The box the sparks cover (with their streaks), or null when there are none. */
export function poolBounds(pool: SparkPool, streak: number): { left: number; top: number; right: number; bottom: number } | null {
  if (pool.n === 0) return null;
  let l = Infinity;
  let t = Infinity;
  let r = -Infinity;
  let b = -Infinity;
  for (let i = 0; i < pool.n; i++) {
    const x = pool.x[i];
    const y = pool.y[i];
    const tx = x - pool.vx[i] * streak;
    const ty = y - pool.vy[i] * streak;
    l = Math.min(l, x, tx);
    t = Math.min(t, y, ty);
    r = Math.max(r, x, tx);
    b = Math.max(b, y, ty);
  }
  return { left: l, top: t, right: r, bottom: b };
}
