/**
 * How it grows (pure). Threads look for free room and fork there, so they spread like real mycelium; every thread is as
 * thick as all that hangs on it needs. What is torn off comes back from the stumps, first as a white thread.
 */
import type { Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

export interface Web {
  n: number;
  x: Float32Array;
  y: Float32Array;
  /** The one it grew out of; -1 at a root. */
  from: Int32Array;
  /** Full thickness, css px. */
  r: Float32Array;
  /** Way from the root, css px. */
  way: Float32Array;
}

export interface Colony {
  /** Where threads want to go. */
  goals: readonly Point[];
  roots: readonly Point[];
  step: number;
  /** A goal is reached at this distance; from this distance it is seen. */
  near: number;
  far: number;
  most: number;
  tip: number;
  thickest: number;
  /** Side threads of fewer steps than this are left out: they look like thorns. */
  least: number;
  /** Nothing grows here. */
  shut: (x: number, y: number) => boolean;
}

/** Two threads of thickness 1 need one of 2 ** (1 / SHARE) to feed them. */
const SHARE = 2.15;

export function grow(c: Colony, rng: Rng): Web {
  const x: number[] = c.roots.map((p) => p.x);
  const y: number[] = c.roots.map((p) => p.y);
  const from: number[] = c.roots.map(() => -1);
  const way: number[] = c.roots.map(() => 0);
  const goals = c.goals.map((p) => ({ ...p, best: -1, d: Infinity }));
  let seen = 0;
  for (let round = 0; round < 400 && goals.length && x.length < c.most; round++) {
    // Only the new ones can be nearer than what a goal knows already.
    for (const g of goals) {
      for (let i = seen; i < x.length; i++) {
        const d = Math.hypot(x[i] - g.x, y[i] - g.y);
        if (d < g.d) [g.d, g.best] = [d, i];
      }
    }
    seen = x.length;
    const pull = new Map<number, Point>();
    for (let j = goals.length - 1; j >= 0; j--) {
      const g = goals[j];
      if (g.d < c.near) {
        goals[j] = goals[goals.length - 1];
        goals.pop();
        continue;
      }
      // In the beginning they are far from everything.
      if (g.d > c.far && round > 90) continue;
      const p = pull.get(g.best) ?? { x: 0, y: 0 };
      p.x += (g.x - x[g.best]) / g.d;
      p.y += (g.y - y[g.best]) / g.d;
      pull.set(g.best, p);
    }
    for (const [i, p] of pull) {
      const long = Math.hypot(p.x, p.y) || 1;
      const turn = Math.atan2(p.y / long, p.x / long) + between(rng, -0.42, 0.42);
      const [nx, ny] = [x[i] + Math.cos(turn) * c.step, y[i] + Math.sin(turn) * c.step];
      if (c.shut(nx, ny) || x.length >= c.most) continue;
      x.push(nx);
      y.push(ny);
      from.push(i);
      way.push(way[i] + c.step);
    }
    if (x.length === seen) break;
  }
  const n = x.length;
  const load = new Float32Array(n);
  const r = new Float32Array(n);
  const reach = new Int32Array(n);
  const main = new Int32Array(n).fill(-1);
  for (let i = n - 1; i >= 0; i--) {
    const p = from[i];
    if (p >= 0 && (main[p] < 0 || reach[i] + 1 > reach[p])) [reach[p], main[p]] = [reach[i] + 1, i];
  }
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const p = from[i];
    if (p >= 0 && (out[p] || (main[p] !== i && reach[i] + 1 < c.least))) out[i] = 1;
  }
  for (let i = n - 1; i >= 0; i--) {
    if (out[i]) continue;
    if (load[i] === 0) load[i] = c.tip ** SHARE;
    const own = load[i] ** (1 / SHARE);
    r[i] = c.thickest * Math.tanh(own / c.thickest);
    if (from[i] >= 0) load[from[i]] += load[i];
  }
  return { n, x: Float32Array.from(x), y: Float32Array.from(y), from: Int32Array.from(from), r, way: Float32Array.from(way) };
}

/** Numbers of a thread for the graphics card: from x, y, to x, y, thickness there and here, how young, how dry. */
export const STRIDE = 8;

/** One web and how far it has come. */
export class Living {
  /** 0..1: is there; how thick; how dry. */
  readonly there: Float32Array;
  readonly thick: Float32Array;
  readonly dry: Float32Array;
  /** Seconds until it may grow again. */
  readonly wait: Float32Array;
  readonly out: Float32Array<ArrayBuffer>;
  /** Whether it wants to grow at all. */
  alive: boolean;
  /** How fast threads run, css px a second, and how fast they grow thick. */
  pace = 90;
  fill = 0.8;
  /** A swelling that walks along them: where it is (way), 0..1 how strong. */
  swell = { at: 0, much: 0 };

  /** `pale`: 0..1 how much of its first white a full-grown thread keeps. */
  constructor(readonly web: Web, private readonly step_: number, private readonly k: number, full: number, private readonly pale = 0) {
    const n = web.n;
    this.alive = full > 0;
    this.there = new Float32Array(n).fill(full);
    this.thick = new Float32Array(n).fill(full);
    this.dry = new Float32Array(n);
    this.wait = new Float32Array(n);
    this.out = new Float32Array(n * STRIDE);
    this.write();
  }

  /** Off with it. */
  tear(i: number, seconds: number): void {
    this.there[i] = this.thick[i] = this.dry[i] = 0;
    this.wait[i] = seconds;
  }

  /** True while something grows. */
  step(dt: number): boolean {
    const { there, thick, wait, web } = this;
    const run = (this.pace / this.step_) * 0.5 * dt;
    let moving = this.swell.much > 0.004;
    if (this.alive) {
      for (let i = 0; i < web.n; i++) {
        if (wait[i] > 0) {
          wait[i] -= dt;
          moving = true;
          continue;
        }
        const p = web.from[i];
        if (there[i] < 1 && (p < 0 || there[p] >= 0.5)) {
          there[i] = Math.min(1, there[i] + run);
          moving = true;
        }
        if (thick[i] < there[i]) {
          thick[i] = Math.min(there[i], thick[i] + this.fill * dt * (0.35 + 0.65 * there[i]));
          moving = true;
        }
      }
    }
    return moving;
  }

  write(): void {
    const { web, there, thick, dry, out, swell, k } = this;
    for (let i = 0; i < web.n; i++) {
      const o = i * STRIDE;
      const p = web.from[i];
      const a = p < 0 ? i : p;
      const t = there[i];
      const size = (j: number) => {
        if (web.r[j] === 0) return 0;
        const d = (web.way[j] - swell.at) / (46 * k);
        return web.r[j] * (0.16 + 0.84 * thick[j]) * (1 + 0.55 * swell.much * Math.exp(-d * d)) * (1 - 0.35 * dry[j]) + 0.35 * k * (1 - thick[j]);
      };
      out[o] = web.x[a];
      out[o + 1] = web.y[a];
      out[o + 2] = web.x[a] + (web.x[i] - web.x[a]) * t;
      out[o + 3] = web.y[a] + (web.y[i] - web.y[a]) * t;
      out[o + 4] = t < 0.03 ? 0 : there[a] < 0.4 ? size(i) * 0.5 : size(a);
      out[o + 5] = t < 0.03 ? 0 : size(i);
      out[o + 6] = Math.max(this.pale, 1 - thick[i]);
      out[o + 7] = dry[i];
    }
  }
}
