/** Where we stand, where every wave is, and the small waves a hand makes (all pure). How it looks is in tide.glsl.ts. */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";

/** Depth at which the letters stand, in heights of our eyes. */
const LETTERS = 5.84;

export function shoreOf(s: SurfaceScene) {
  const foot = s.ink.top + s.ink.height;
  // We look over the letters' heads, as over men who stand in the water before us.
  const horizon = foot - s.ink.height * 1.38;
  const deep = LETTERS * (foot - horizon);
  const zOf = (y: number) => deep / Math.max(1, y - horizon);
  const unit = deep / 450;
  return { foot, horizon, deep, unit, zOf, letters: LETTERS, rest: zOf(foot + 48 * unit), reach: zOf(foot + (s.height - foot) * 0.56), middle: s.ink.left + s.ink.width * 0.62 };
}
export type Shore = ReturnType<typeof shoreOf>;

/** A smooth line through points (steps between them may differ). */
export function along(at: readonly number[], to: readonly number[], x: number): number {
  const n = at.length - 1;
  if (x <= at[0]) return to[0];
  if (x >= at[n]) return to[n];
  let i = 0;
  while (x > at[i + 1]) i++;
  const long = at[i + 1] - at[i];
  const lean = (k: number) => {
    if (k === 0 || k === n) return 0;
    const [a, b] = [(to[k] - to[k - 1]) / (at[k] - at[k - 1]), (to[k + 1] - to[k]) / (at[k + 1] - at[k])];
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  const t = (x - at[i]) / long;
  const [a, b, c, d] = [(1 + 2 * t) * (1 - t) ** 2, t * (1 - t) ** 2, t * t * (3 - 2 * t), t * t * (t - 1)];
  return a * to[i] + b * long * lean(i) + c * to[i + 1] + d * long * lean(i + 1);
}

/** The age of a wave: 0 far out in the fog, 2 = it stands up behind the letters, 2.2 = on them, 2.6 = as far as it runs. */
const AGE = [0, 1, 2, 2.2, 2.4, 2.6, 3];
export function waveAt(age: number, w: Shore, hard: number) {
  const z = Math.exp(along(AGE, [30, 13, w.letters * 1.2, w.letters * 0.98, w.letters * 0.66, w.reach, w.reach].map(Math.log), age));
  const high = along(AGE, [0.4, 0.72, 1.06, 0.78 * hard, 0.36 * hard, 0.02, 0], age);
  return { z, high, broken: along(AGE, [0.1, 0.2, 0.36, 0.95, 1, 1, 1], age) };
}

/** Of one round, 0..1 (0 = the moment before the wave falls, where everything comes to rest): the water's edge, foam, wet sand. */
export function shoreAt(f: number, w: Shore, wave: number) {
  const back = along([0, 0.3, 0.62, 1], [w.rest, w.rest * 1.07, w.reach, w.rest], f);
  return {
    edge: f > 0.62 ? back : Math.min(f > 0.3 ? w.rest * 1.07 : back, f > 0.2 ? wave : 99),
    last: f < 0.42 ? w.reach * 1.03 : w.reach,
    foam: along([0, 0.2, 0.45, 0.62, 1], [0.62, 0.66, 1.2, 1.25, 0.62], f),
    wet: along([0, 0.4, 0.6, 1], [0.8, 0.72, 1, 0.8], f),
    line: along([0, 0.45, 0.62, 1], [0.55, 0.3, 1, 0.55], f),
  };
}

/** Small waves on the ground before us: a sheet of water that hands push. */
export class Pool {
  readonly cols = 180;
  readonly rows = 128;
  /** Height and foam of every cell, as the graphics card reads it. */
  readonly data = new Float32Array(this.cols * this.rows * 2);
  /** The graphics card has not seen it yet. */
  dirty = true;
  readonly dx: number;
  readonly dz: number;
  readonly left: number;
  readonly near = 1.5;
  private readonly speed: Float32Array;
  /** 0 where a letter stands. */
  private readonly free: Uint8Array;
  private owed = 0;
  awake = false;

  constructor(width: number, w: Shore, blocked: (x: number) => boolean) {
    const far = 11;
    this.left = ((-w.middle * w.letters) / w.deep) * 1.25;
    this.dx = (((width - w.middle) * w.letters) / w.deep * 1.25 - this.left) / this.cols;
    this.dz = (far - this.near) / this.rows;
    this.speed = new Float32Array(this.cols * this.rows);
    this.free = new Uint8Array(this.cols * this.rows).fill(1);
    const row = Math.round((w.letters - this.near) / this.dz);
    for (let i = 0; i < this.cols; i++) {
      const px = w.middle + ((this.left + (i + 0.5) * this.dx) * w.deep) / w.letters;
      if (blocked(px)) for (const r of [row, row + 1]) this.free[r * this.cols + i] = 0;
    }
  }

  /** A push at X, z towards (dx, dz), `wide` units broad. With no direction it is a stone. */
  push(X: number, z: number, dx: number, dz: number, wide: number, much: number, foam: number): void {
    const { cols, rows, data } = this;
    const [i0, i1] = [Math.floor((X - 2 * wide - this.left) / this.dx), Math.ceil((X + 2 * wide - this.left) / this.dx)];
    const [j0, j1] = [Math.floor((z - 2 * wide - this.near) / this.dz), Math.ceil((z + 2 * wide - this.near) / this.dz)];
    const stone = dx === 0 && dz === 0;
    for (let j = Math.max(1, j0); j <= Math.min(rows - 2, j1); j++) {
      for (let i = Math.max(1, i0); i <= Math.min(cols - 2, i1); i++) {
        const a = (this.left + (i + 0.5) * this.dx - X) / wide;
        const b = (this.near + (j + 0.5) * this.dz - z) / wide;
        const near = Math.exp(-(a * a + b * b) * 1.7);
        const o = (j * cols + i) * 2;
        data[o] = clamp(data[o] + much * near * (stone ? -1 : 0.3 + 1.15 * (a * dx + b * dz)), -0.3, 0.5);
        data[o + 1] = Math.min(1.1, data[o + 1] + foam * near);
      }
    }
    this.awake = true;
  }

  /** True while the water still moves. */
  step(dt: number, edge: number): boolean {
    if (!this.awake) return false;
    this.owed = Math.min(0.05, this.owed + dt);
    const { cols, rows, data, speed, free } = this;
    const wide = cols;
    let most = 0;
    for (const h = 0.0125; this.owed >= h; this.owed -= h) {
      const [kx, kz] = [(4.2 * h) / this.dx ** 2, (4.2 * h) / this.dz ** 2];
      const [calm, dry, drain] = [Math.exp(-h * 0.85), Math.exp(-h * 0.42), Math.exp(-h * 0.62)];
      const shore = clamp(Math.floor((edge - this.near) / this.dz), 0, rows);
      most = 0;
      for (let j = 1; j < rows - 1; j++) {
        const slow = j < shore ? Math.exp(-h * 2.6) : j > rows - 14 ? 0.96 : calm;
        for (let i = 1; i < cols - 1; i++) {
          const o = (j * wide + i) * 2;
          const y = data[o];
          speed[j * cols + i] = (speed[j * cols + i] + (data[o - 2] + data[o + 2] - 2 * y) * kx + (data[o - wide * 2] + data[o + wide * 2] - 2 * y) * kz - y * h * 0.8) * slow * free[j * cols + i];
        }
      }
      for (let j = 1; j < rows - 1; j++) {
        for (let i = 1; i < cols - 1; i++) {
          const o = (j * wide + i) * 2;
          data[o] = free[j * cols + i] ? clamp(data[o] + speed[j * cols + i] * h, -0.4, 0.6) : 0;
          data[o + 1] *= j < shore ? drain : dry;
          most = Math.max(most, Math.abs(data[o]) * 4, data[o + 1] * 0.35);
        }
      }
    }
    if (most > 0 && most < 0.022) {
      this.awake = false;
      data.fill(0);
      speed.fill(0);
    }
    this.dirty = true;
    return this.awake;
  }
}
