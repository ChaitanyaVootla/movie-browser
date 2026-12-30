/** Small round lumps of snow: they break off the walls of a furrow, roll down, and lie there until the wind takes them. */
import type { Rng } from "../kit";
import { hidden, slopeAt, type Field } from "./field";
import { GRAIN, GRAIN_KIND } from "./grains";

export const MAX_CLUMPS = 170;

export interface Clumps {
  /** Laid out like a grain, and drawn like one. */
  data: Float32Array;
  w: Float32Array;
  vx: Float32Array;
  vw: Float32Array;
  /** How long it may still roll, s; 0 = it lies. */
  left: Float32Array;
  n: number;
  rolling: number;
}

export const createClumps = (): Clumps => ({
  data: new Float32Array(MAX_CLUMPS * GRAIN), w: new Float32Array(MAX_CLUMPS), vx: new Float32Array(MAX_CLUMPS), vw: new Float32Array(MAX_CLUMPS), left: new Float32Array(MAX_CLUMPS), n: 0, rolling: 0,
});

export function dropClump(c: Clumps, rng: Rng, x: number, w: number, size: number, vx: number, vw: number): void {
  // Full: one of the old ones makes room.
  const k = c.n < MAX_CLUMPS ? c.n++ : Math.floor(rng() * MAX_CLUMPS);
  c.data.set([x, -99, 0, 0, size, 1, GRAIN_KIND.clod, rng()], k * GRAIN);
  c.w[k] = Math.max(0, w);
  c.vx[k] = vx;
  c.vw[k] = vw;
  c.left[k] = 1.5;
  c.rolling++;
}

function take(c: Clumps, k: number): void {
  const z = --c.n;
  if (z === k) return;
  c.data.copyWithin(k * GRAIN, z * GRAIN, z * GRAIN + GRAIN);
  for (const list of [c.w, c.vx, c.vw, c.left]) list[k] = list[z];
}

export function stepClumps(c: Clumps, f: Field, dt: number): void {
  if (!c.rolling) return;
  c.rolling = 0;
  for (let k = c.n - 1; k >= 0; k--) {
    if (c.left[k] <= 0) continue;
    const at = k * GRAIN;
    const g = slopeAt(f, c.data[at], c.w[k]);
    const slow = 1 / (1 + dt * 3.4);
    c.vx[k] = (c.vx[k] - g.dx * 620 * dt) * slow;
    c.vw[k] = (c.vw[k] - g.dw * 620 * dt) * slow;
    c.data[at] += c.vx[k] * dt;
    c.w[k] = Math.max(0, c.w[k] + c.vw[k] * dt);
    const size = c.data[at + 4];
    const y = slopeAt(f, c.data[at], c.w[k]).y - size * 0.45;
    c.data[at + 1] = y;
    c.left[k] -= dt;
    if (c.left[k] < 1.1 && Math.hypot(c.vx[k], c.vw[k]) < 7) c.left[k] = 0;
    // Behind a rim it is out of sight.
    c.data[at + 5] = hidden(f, c.data[at], c.w[k], y) ? 0 : 1;
    if (c.left[k] > 0) c.rolling++;
    else c.left[k] = 0;
  }
}

/** A hand passes: what lies there rolls again. */
export function stirClumps(c: Clumps, x: number, w: number, r: number, vx: number): void {
  for (let k = 0; k < c.n; k++) {
    if (c.left[k] > 0 || Math.abs(c.data[k * GRAIN] - x) > r || Math.abs(c.w[k] - w) > r) continue;
    c.left[k] = 1.2;
    c.vx[k] = vx;
    c.vw[k] = 0;
    c.rolling++;
  }
}

/** Drifting snow buries them, behind the front of a gust from the right. */
export function buryClumps(c: Clumps, amount: number, front: number): void {
  for (let k = c.n - 1; k >= 0; k--) {
    const at = k * GRAIN;
    if (c.data[at] < front) continue;
    c.data[at + 4] -= amount * 1.6;
    c.data[at + 1] += amount * 0.7;
    if (c.data[at + 4] < 0.5) take(c, k);
  }
}
