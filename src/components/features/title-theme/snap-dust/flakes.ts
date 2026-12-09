/**
 * Ash flakes. Flat, irregular four-sided chips that tumble: each turns in the
 * plane and flips about its own axis (its width foreshortens with the flip,
 * so it flickers like a flake of burnt paper catching the light), and loses
 * its colour to ash grey as it drifts.
 *
 * Two kinds of flight:
 * - FREE: carried by a slow wind with a little turbulence, thinning out with
 *   age and past a fade line on the right. The snap and the scroll use it.
 * - PATH: a timed curve (a quadratic Bezier) from a start to a home cell, that
 *   always arrives. Lifts, Tony's ring and Endgame's return use it; on arrival
 *   the cell is reported so the caller can put its pixels back.
 *
 * Stored as typed arrays (structure of arrays); removal swaps in the last one.
 * Drawn as one path per (tone, ash, alpha) bucket.
 */

import type { Rng } from "./order";

export const MODE_FREE = 1;
export const MODE_PATH = 2;
/** Ease of a PATH flight: in-out (lift, ring) or out (arriving from afar). */
export const EASE_IN_OUT = 0;
export const EASE_OUT = 1;

export const ASH_STEPS = 6;
export const ALPHA_STEPS = 4;

export interface FlakePool {
  cap: number;
  count: number;
  x: Float32Array;
  y: Float32Array;
  vx: Float32Array;
  vy: Float32Array;
  age: Float32Array;
  /** FREE: lifetime, s. PATH: flight time, s (after `delay`). */
  life: Float32Array;
  delay: Float32Array;
  size: Float32Array;
  angle: Float32Array;
  spin: Float32Array;
  flip: Float32Array;
  flipSpeed: Float32Array;
  tone: Uint8Array;
  mode: Uint8Array;
  ease: Uint8Array;
  /** The cell a PATH flake lands in, or -1. FREE flakes keep it for bookkeeping. */
  cell: Int32Array;
  ash0: Float32Array;
  ash1: Float32Array;
  p0x: Float32Array;
  p0y: Float32Array;
  p1x: Float32Array;
  p1y: Float32Array;
  p2x: Float32Array;
  p2y: Float32Array;
  /** Flutter across the path, px. */
  wobble: Float32Array;
  seed: Float32Array;
  /** Corners in the flake's own frame, 8 per flake (x0 y0 .. x3 y3), unit size. */
  shape: Float32Array;
  /** Per frame, from the step. */
  alpha: Float32Array;
  ashNow: Float32Array;
  /** Cells whose PATH flake arrived this step (`landedCount` of them). */
  landed: Int32Array;
  landedCount: number;
}

export function createPool(cap: number): FlakePool {
  const f = () => new Float32Array(cap);
  return {
    cap,
    count: 0,
    x: f(),
    y: f(),
    vx: f(),
    vy: f(),
    age: f(),
    life: f(),
    delay: f(),
    size: f(),
    angle: f(),
    spin: f(),
    flip: f(),
    flipSpeed: f(),
    tone: new Uint8Array(cap),
    mode: new Uint8Array(cap),
    ease: new Uint8Array(cap),
    cell: new Int32Array(cap),
    ash0: f(),
    ash1: f(),
    p0x: f(),
    p0y: f(),
    p1x: f(),
    p1y: f(),
    p2x: f(),
    p2y: f(),
    wobble: f(),
    seed: f(),
    shape: new Float32Array(cap * 8),
    alpha: f(),
    ashNow: f(),
    landed: new Int32Array(cap),
    landedCount: 0,
  };
}

const FLOAT_FIELDS = [
  "x",
  "y",
  "vx",
  "vy",
  "age",
  "life",
  "delay",
  "size",
  "angle",
  "spin",
  "flip",
  "flipSpeed",
  "ash0",
  "ash1",
  "p0x",
  "p0y",
  "p1x",
  "p1y",
  "p2x",
  "p2y",
  "wobble",
  "seed",
  "alpha",
  "ashNow",
] as const;

function removeAt(p: FlakePool, i: number) {
  const last = p.count - 1;
  if (i !== last) {
    for (const key of FLOAT_FIELDS) p[key][i] = p[key][last];
    p.tone[i] = p.tone[last];
    p.mode[i] = p.mode[last];
    p.ease[i] = p.ease[last];
    p.cell[i] = p.cell[last];
    p.shape.copyWithin(i * 8, last * 8, last * 8 + 8);
  }
  p.count = last;
}

export function clearPool(p: FlakePool) {
  p.count = 0;
  p.landedCount = 0;
}

/** A new flake with a random shape and tumble; -1 when the pool is full. */
function spawn(p: FlakePool, size: number, tone: number, rng: Rng, cell: number): number {
  if (p.count >= p.cap) return -1;
  const i = p.count++;
  p.size[i] = size;
  p.tone[i] = tone;
  p.cell[i] = cell;
  p.age[i] = 0;
  p.delay[i] = 0;
  p.angle[i] = rng() * Math.PI * 2;
  p.spin[i] = (rng() < 0.5 ? -1 : 1) * (1.2 + rng() * 4.2);
  p.flip[i] = rng() * Math.PI * 2;
  p.flipSpeed[i] = (2 + rng() * 6.5) * (rng() < 0.5 ? -1 : 1);
  p.seed[i] = rng();
  p.wobble[i] = 0;
  p.alpha[i] = 0;
  p.ashNow[i] = 0;
  // Irregular: four corners at roughly 45/135/225/315 degrees, each pulled in a
  // different amount, and the whole chip stretched one way.
  const aspect = 0.55 + rng() * 0.9;
  for (let k = 0; k < 4; k += 1) {
    const theta = Math.PI * (0.25 + 0.5 * k) + (rng() - 0.5) * 0.9;
    const r = 0.45 + rng() * 0.55;
    p.shape[i * 8 + k * 2] = Math.cos(theta) * r * aspect;
    p.shape[i * 8 + k * 2 + 1] = Math.sin(theta) * r;
  }
  return i;
}

export function spawnFree(
  p: FlakePool,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  tone: number,
  life: number,
  ash0: number,
  ash1: number,
  rng: Rng,
  cell = -1
): number {
  const i = spawn(p, size, tone, rng, cell);
  if (i < 0) return i;
  p.mode[i] = MODE_FREE;
  p.x[i] = x;
  p.y[i] = y;
  p.vx[i] = vx;
  p.vy[i] = vy;
  p.life[i] = life;
  p.ash0[i] = ash0;
  p.ash1[i] = ash1;
  return i;
}

export interface PathSpec {
  x0: number;
  y0: number;
  /** Control point. */
  cx: number;
  cy: number;
  x1: number;
  y1: number;
  delay: number;
  duration: number;
  ease: number;
  wobble: number;
}

export function spawnPath(
  p: FlakePool,
  path: PathSpec,
  size: number,
  tone: number,
  ash0: number,
  ash1: number,
  rng: Rng,
  cell: number
): number {
  const i = spawn(p, size, tone, rng, cell);
  if (i < 0) return i;
  p.mode[i] = MODE_PATH;
  p.p0x[i] = path.x0;
  p.p0y[i] = path.y0;
  p.p1x[i] = path.cx;
  p.p1y[i] = path.cy;
  p.p2x[i] = path.x1;
  p.p2y[i] = path.y1;
  p.x[i] = path.x0;
  p.y[i] = path.y0;
  p.vx[i] = 0;
  p.vy[i] = 0;
  p.delay[i] = path.delay;
  p.life[i] = Math.max(0.05, path.duration);
  p.ease[i] = path.ease;
  p.wobble[i] = path.wobble;
  p.ash0[i] = ash0;
  p.ash1[i] = ash1;
  return i;
}

/** Turn a PATH flake into a FREE one where it is (its letter went while it was up). */
export function release(p: FlakePool, i: number, life: number) {
  p.mode[i] = MODE_FREE;
  p.age[i] = 0;
  p.life[i] = life;
  p.ash0[i] = p.ashNow[i];
  p.ash1[i] = 1;
}

function smooth(e0: number, e1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
}

export interface WindEnv {
  dt: number;
  /** Seconds, for the turbulence. */
  time: number;
  /** Wind velocity, px/s (device px of the canvas). */
  windX: number;
  windY: number;
  /** Turbulence strength, px/s. */
  turb: number;
  /** How quickly a flake takes the wind's speed, 1/s. */
  grip: number;
  /** FREE flakes thin out between these x (px). */
  fadeX0: number;
  fadeX1: number;
  /** Seconds a FREE flake takes to lose its colour. */
  ashTime: number;
}

/** One step for every flake. Returns how many are left. Arrivals go to `landed`. */
export function stepFlakes(p: FlakePool, env: WindEnv): number {
  const { dt, time, windX, windY, turb, grip, fadeX0, fadeX1, ashTime } = env;
  const pull = Math.min(1, dt * grip);
  p.landedCount = 0;
  let i = 0;
  while (i < p.count) {
    const age = p.age[i] + dt;
    p.age[i] = age;
    p.angle[i] += p.spin[i] * dt;
    p.flip[i] += p.flipSpeed[i] * dt;
    const s = p.seed[i];
    if (p.mode[i] === MODE_FREE) {
      const life = p.life[i];
      if (age >= life) {
        removeAt(p, i);
        continue;
      }
      let x = p.x[i];
      let y = p.y[i];
      // Each flake rides the wind at its own weight; the air curls a little.
      const tx = Math.sin(y * 0.021 + time * 1.3 + s * 17) * turb;
      const ty = Math.cos(x * 0.017 - time * 1.1 + s * 29) * turb * 0.8;
      const wx = windX * (0.55 + 0.9 * s) + tx;
      const wy = windY * (0.6 + 0.8 * s) + ty;
      p.vx[i] += (wx - p.vx[i]) * pull;
      p.vy[i] += (wy - p.vy[i]) * pull;
      x += p.vx[i] * dt;
      y += p.vy[i] * dt;
      p.x[i] = x;
      p.y[i] = y;
      const alpha =
        Math.min(1, age / 0.1) * (1 - smooth(life - 1.1, life, age)) * (1 - smooth(fadeX0, fadeX1, x));
      if (alpha < 0.03 && age > 0.3) {
        removeAt(p, i);
        continue;
      }
      p.alpha[i] = alpha;
      p.ashNow[i] = p.ash0[i] + (p.ash1[i] - p.ash0[i]) * smooth(0, ashTime, age);
    } else {
      const t = age - p.delay[i];
      if (t < 0) {
        p.alpha[i] = 0;
        i += 1;
        continue;
      }
      const u = t / p.life[i];
      if (u >= 1) {
        p.landed[p.landedCount++] = p.cell[i];
        removeAt(p, i);
        continue;
      }
      const e = p.ease[i] === EASE_OUT ? 1 - (1 - u) * (1 - u) * (1 - u) : u * u * (3 - 2 * u);
      const a = (1 - e) * (1 - e);
      const b = 2 * (1 - e) * e;
      const c = e * e;
      const bx = a * p.p0x[i] + b * p.p1x[i] + c * p.p2x[i];
      const by = a * p.p0y[i] + b * p.p1y[i] + c * p.p2y[i];
      const flutter = Math.sin(Math.PI * u) * p.wobble[i];
      p.x[i] = bx + Math.sin(age * 7.3 + s * 40) * flutter;
      p.y[i] = by + Math.cos(age * 5.9 + s * 23) * flutter * 0.6;
      p.alpha[i] = Math.min(1, t / 0.08);
      p.ashNow[i] = p.ash0[i] + (p.ash1[i] - p.ash0[i]) * e;
    }
    i += 1;
  }
  return p.count;
}

/**
 * Draw every flake, one path per bucket. `fills` has one style per
 * (tone, ash step, alpha step): index (tone * ASH_STEPS + ash) * ALPHA_STEPS + alpha.
 * Coordinates are canvas px after the context's own transform.
 */
export function drawFlakes(
  ctx: CanvasRenderingContext2D,
  p: FlakePool,
  fills: readonly string[],
  scratch: { order: Int32Array; keys: Int32Array; counts: Int32Array; starts: Int32Array }
) {
  const buckets = fills.length;
  const { counts, starts, order } = scratch;
  counts.fill(0);
  const key = (i: number) => {
    const alpha = p.alpha[i];
    const aStep = Math.round(alpha * ALPHA_STEPS) - 1;
    if (aStep < 0) return -1;
    const ash = Math.min(ASH_STEPS - 1, Math.max(0, Math.round(p.ashNow[i] * (ASH_STEPS - 1))));
    return (p.tone[i] * ASH_STEPS + ash) * ALPHA_STEPS + aStep;
  };
  // Each flake's bucket, worked out once.
  const { keys } = scratch;
  for (let i = 0; i < p.count; i += 1) {
    const k = key(i);
    keys[i] = k;
    if (k >= 0 && k < buckets) counts[k] += 1;
  }
  let sum = 0;
  for (let k = 0; k < buckets; k += 1) {
    starts[k] = sum;
    sum += counts[k];
    counts[k] = 0;
  }
  for (let i = 0; i < p.count; i += 1) {
    const k = keys[i];
    if (k >= 0 && k < buckets) order[starts[k] + counts[k]++] = i;
  }
  const { shape } = p;
  for (let k = 0; k < buckets; k += 1) {
    const n = counts[k];
    if (n === 0) continue;
    ctx.fillStyle = fills[k];
    ctx.beginPath();
    for (let j = starts[k]; j < starts[k] + n; j += 1) {
      const i = order[j];
      const half = p.size[i] * 0.5;
      // Flat chip: the flip squeezes its width, never quite to nothing.
      const squeeze = Math.max(0.18, Math.abs(Math.cos(p.flip[i]))) * half;
      const ca = Math.cos(p.angle[i]);
      const sa = Math.sin(p.angle[i]);
      const x = p.x[i];
      const y = p.y[i];
      const o = i * 8;
      for (let c = 0; c < 4; c += 1) {
        const lx = shape[o + c * 2] * squeeze;
        const ly = shape[o + c * 2 + 1] * half;
        const px = x + lx * ca - ly * sa;
        const py = y + lx * sa + ly * ca;
        if (c === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      // No closePath: fill() closes every subpath itself, and closePath is costly here.
    }
    ctx.fill();
  }
}
