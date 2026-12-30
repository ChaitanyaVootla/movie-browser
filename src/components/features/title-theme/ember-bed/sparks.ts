/** Sparks with the trace each leaves, steam and smoke, and crumbs of snow. Pure; css px, y down, seconds. */
import type { Rng } from "../kit";

export const MOST_SPARKS = 72;
export const TRAIL = 20;
export const MOST_PIECES = 900;
export const MOST_SPOTS = 72;
const TRAIL_STEP = 1 / 26;

export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  seed: number;
  /** Where it was, newest first, a point every 1/26 s. */
  trail: Float32Array;
  points: number;
  owed: number;
}

export function strike(list: Spark[], x: number, y: number, vx: number, vy: number, life: number, size: number, rng: Rng): void {
  if (list.length >= MOST_SPARKS) return;
  const trail = new Float32Array(TRAIL * 2);
  trail[0] = x;
  trail[1] = y;
  list.push({ x, y, vx, vy, age: 0, life, size, seed: rng() * 40, trail, points: 1, owed: 0 });
}

/** `wind` in px/s; the air above the fire rises and curls. */
export function stepSparks(list: Spark[], wind: number, s: number, time: number, dt: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += dt;
    // The trace fades for a while after the spark itself is out.
    if (p.age > p.life + 0.7) {
      list.splice(i, 1);
      continue;
    }
    if (p.age < p.life) {
      const drag = 1 - Math.exp(-dt * 1.7);
      const curl = Math.sin(time * 3.1 + p.seed + p.y * 0.021) * 60 + Math.sin(time * 7.3 + p.seed * 2 + p.x * 0.034) * 34;
      p.vx += (wind + curl * s - p.vx) * drag;
      p.vy += (-58 * s + Math.cos(time * 4.3 + p.seed * 3 + p.x * 0.026) * 62 * s - p.vy) * drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    p.owed += dt;
    while (p.owed >= TRAIL_STEP) {
      p.owed -= TRAIL_STEP;
      p.trail.copyWithin(2, 0, (TRAIL - 1) * 2);
      p.trail[0] = p.x;
      p.trail[1] = p.y;
      p.points = Math.min(TRAIL, p.points + 1);
    }
  }
}

/** Pieces of the traces for the renderer: x0 y0 x1 y1, two half widths, two brightnesses. Returns how many. */
export function writeTraces(list: readonly Spark[], time: number, out: Float32Array): number {
  let n = 0;
  for (const p of list) {
    const gone = Math.max(0, p.age - p.life) / 0.7;
    const t = Math.min(1, p.age / p.life);
    const hot = (1.35 - 0.75 * t) * (0.85 + 0.15 * Math.sin(time * 31 + p.seed)) * (gone > 0 ? 0 : 1);
    const dim = (0.62 - 0.25 * t) * (1 - gone);
    if (dim <= 0.004) continue;
    let x = p.x;
    let y = p.y;
    let w = p.size;
    let b = hot;
    // It thins out to its own end, also while it is still short. Plain numbers here: hundreds of pieces a frame, and a small array for each is what costs.
    for (let i = 0; i < p.points && n < MOST_PIECES; i++) {
      const left = 1 - (i + p.owed / TRAIL_STEP) / p.points;
      if (left <= 0) break;
      const x1 = p.trail[i * 2];
      const y1 = p.trail[i * 2 + 1];
      const w1 = p.size * (0.12 + 0.6 * left);
      const b1 = dim * left * Math.sqrt(left);
      if (i > 0 || gone === 0) {
        const o = n++ * 8;
        out[o] = x1;
        out[o + 1] = y1;
        out[o + 2] = x;
        out[o + 3] = y;
        out[o + 4] = w1;
        out[o + 5] = w;
        out[o + 6] = b1;
        out[o + 7] = b;
      }
      x = x1;
      y = y1;
      w = w1;
      b = b1;
    }
  }
  return n;
}

export interface Puff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  grow: number;
  age: number;
  life: number;
  thick: number;
  seed: number;
  turn: number;
}

export function stepPuffs(list: Puff[], wind: number, dt: number): void {
  for (let i = list.length - 1; i >= 0; i--) {
    const p = list[i];
    p.age += dt;
    if (p.age >= p.life) {
      list.splice(i, 1);
      continue;
    }
    const drag = 1 - Math.exp(-dt * 1.9);
    p.vx += (wind * 0.8 - p.vx) * drag;
    p.vy += (-34 - p.vy) * drag * 0.6;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.r += p.grow * dt;
    p.turn += dt * 0.35 * (p.seed > 0.5 ? 1 : -1);
  }
}

export interface Crumb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  /** It ends at this height: on the snow, or in the fire. */
  floor: number;
  /** It falls into the heat. */
  melts: boolean;
}

/** Returns the crumbs that fell into the fire in this step. */
export function stepCrumbs(list: Crumb[], wind: number, dt: number): Crumb[] {
  const hissed: Crumb[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const c = list[i];
    c.age += dt;
    c.vy += 620 * dt;
    c.vx += (wind * 0.35 - c.vx) * (1 - Math.exp(-dt * 0.9));
    c.x += c.vx * dt;
    c.y += c.vy * dt;
    if (c.y < c.floor && c.age < 4) continue;
    if (c.melts) hissed.push(c);
    list.splice(i, 1);
  }
  return hissed;
}
