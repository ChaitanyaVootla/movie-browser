/**
 * Pure: the mud as a coarse sheet. Height answers like something heavy (a push rolls out as one ring
 * and dies, a dent closes slowly); the sheet's own skin is carried along by what moves through it.
 */
import { clamp } from "../kit";

export const CELL = 11;
/** How strongly neighbours pull at each other in one tick, whatever the size of a cell. */
const THICK = 6.4 / (CELL * CELL);
const SPREAD = 5.12 / (CELL * CELL);
/** It looks whether anything still moves this often, in ticks. */
const LOOKS = 6;
const WAVE = 72;
const DAMP = 9;
/** Closing speed is RISE / DAMP a second. */
const RISE = 11;
const HOLD = 0.55;
/** A pressed shape stays in the mud and closes by this share a second. */
const CLOSES = 1.15;
const DEEPEST = 34;

export class Mud {
  readonly nx: number;
  readonly nz: number;
  /** Height, its slope along x and z, and how much the skin was stirred lately. */
  readonly sheet: Float32Array;
  /** How far the skin was carried from where it belongs. */
  readonly shift: Float32Array;
  private readonly h: Float32Array;
  private readonly v: Float32Array;
  /** The shape that was pressed in: the height comes back to it, not to flat. */
  private readonly print: Float32Array;
  private readonly dx: Float32Array;
  private readonly dz: Float32Array;
  private readonly tmp: Float32Array;
  private rest = 0;
  private ticks = 0;
  /** The sheet was written again since it was last sent to the graphics card. */
  fresh = true;
  /** 0 = nothing moves any more. */
  stir = 0;

  constructor(readonly x0: number, readonly z0: number, width: number, depth: number) {
    this.nx = Math.max(8, Math.ceil(width / CELL) + 1);
    this.nz = Math.max(8, Math.ceil(depth / CELL) + 1);
    const n = this.nx * this.nz;
    this.sheet = new Float32Array(n * 4);
    this.shift = new Float32Array(n * 2);
    [this.h, this.v, this.print, this.dx, this.dz, this.tmp] = [0, 0, 0, 0, 0, 0].map(() => new Float32Array(n));
  }

  private around(x: number, z: number, r: number, each: (i: number, d2: number, ox: number, oz: number) => void): void {
    const [ci, cj, k] = [(x - this.x0) / CELL, (z - this.z0) / CELL, (r * 2.4) / CELL];
    for (let j = Math.max(1, Math.floor(cj - k)); j <= Math.min(this.nz - 2, Math.ceil(cj + k)); j++) {
      for (let i = Math.max(1, Math.floor(ci - k)); i <= Math.min(this.nx - 2, Math.ceil(ci + k)); i++) {
        const [ox, oz] = [this.x0 + i * CELL - x, this.z0 + j * CELL - z];
        const d2 = (ox * ox + oz * oz) / (r * r);
        if (d2 < 5.8) each(j * this.nx + i, d2, ox, oz);
      }
    }
    this.stir = 1;
  }

  /** Pushes the mud down (or up) at a speed; what leaves the middle rises around it. */
  push(x: number, z: number, r: number, speed: number): void {
    this.around(x, z, r, (i, d2) => (this.v[i] += speed * (1 - d2 * 0.8) * Math.exp(-d2)));
  }
  /** Sets a dent at once, at most this deep. */
  dent(x: number, z: number, r: number, depth: number): void {
    this.around(x, z, r, (i, d2) => {
      const want = depth * (1 - d2 * 0.9) * Math.exp(-d2);
      if (want < 0 ? want < this.h[i] : want > this.h[i]) this.h[i] += (want - this.h[i]) * 0.5;
      if (want < 0 ? want < this.print[i] : want > this.print[i]) this.print[i] += (want - this.print[i]) * 0.5;
    });
  }
  /** Drags the skin along. */
  carry(x: number, z: number, r: number, mx: number, mz: number): void {
    this.around(x, z, r, (i, d2) => {
      const k = Math.exp(-d2 * 1.4);
      this.dx[i] = clamp(this.dx[i] + mx * k, -DEEPEST, DEEPEST);
      this.dz[i] = clamp(this.dz[i] + mz * k, -DEEPEST, DEEPEST);
    });
  }

  /** `rate` ticks a second: what rolls slowly needs only thirty. */
  step(dt: number, rate = 60): void {
    if (this.stir <= 0) return;
    this.rest = Math.min(this.rest + dt, 4 / 60);
    let steps = 0;
    while (this.rest >= 1 / rate) {
      this.tick(1 / rate);
      this.rest -= 1 / rate;
      steps++;
    }
    if (steps) this.write();
  }

  private tick(dt: number): void {
    const { nx, nz, h, v, print: p, dx, dz, tmp } = this;
    const c2 = ((WAVE * WAVE) / (CELL * CELL)) * dt;
    const keep = Math.exp(-DAMP * dt);
    const home = Math.exp(-HOLD * dt * 2);
    const close = Math.exp(-CLOSES * dt);
    for (let j = 1; j < nz - 1; j++) {
      for (let i = j * nx + 1, e = i + nx - 2; i < e; i++) {
        const lap = h[i - 1] + h[i + 1] + h[i - nx] + h[i + nx] - 4 * h[i] - (p[i - 1] + p[i + 1] + p[i - nx] + p[i + nx] - 4 * p[i]);
        const vis = v[i - 1] + v[i + 1] + v[i - nx] + v[i + nx] - 4 * v[i];
        tmp[i] = (v[i] + c2 * lap - RISE * (h[i] - p[i]) * dt + THICK * vis) * keep;
      }
    }
    for (let j = 1; j < nz - 1; j++) {
      for (let i = j * nx + 1, e = i + nx - 2; i < e; i++) {
        v[i] = tmp[i];
        p[i] *= close;
        const to = h[i] + v[i] * dt;
        h[i] = to > DEEPEST ? DEEPEST : to < -DEEPEST ? -DEEPEST : to;
      }
    }
    this.ticks++;
    // The skin spreads out slowly: every other tick does.
    if (this.ticks % 2) return;
    for (let j = 1; j < nz - 1; j++) {
      for (let i = j * nx + 1, e = i + nx - 2; i < e; i++) {
        dx[i] = (dx[i] + SPREAD * (dx[i - 1] + dx[i + 1] + dx[i - nx] + dx[i + nx] - 4 * dx[i])) * home;
        dz[i] = (dz[i] + SPREAD * (dz[i - 1] + dz[i + 1] + dz[i - nx] + dz[i + nx] - 4 * dz[i])) * home;
      }
    }
    if (this.ticks % LOOKS) return;
    let most = 0;
    for (let i = 0; i < h.length; i++) most = Math.max(most, Math.abs(h[i]) * 0.5, Math.abs(v[i]) * 0.05, Math.abs(dx[i]) * 0.25, Math.abs(dz[i]) * 0.25);
    this.stir = most < 0.14 ? 0 : Math.min(1, most);
    if (!this.stir) [h, v, p, dx, dz].forEach((a) => a.fill(0));
  }

  private write(): void {
    const { nx, nz, h, v, sheet, shift, dx, dz } = this;
    const k = 1 / (2 * CELL);
    this.fresh = true;
    for (let j = 1; j < nz - 1; j++) {
      for (let i = j * nx + 1, e = i + nx - 2; i < e; i++) {
        const o = i * 4;
        sheet[o] = h[i];
        sheet[o + 1] = (h[i + 1] - h[i - 1]) * k;
        sheet[o + 2] = (h[i + nx] - h[i - nx]) * k;
        sheet[o + 3] = v[i];
        shift[i * 2] = dx[i];
        shift[i * 2 + 1] = dz[i];
      }
    }
  }

  /** Height at a spot. */
  at(x: number, z: number): number {
    const i = clamp((x - this.x0) / CELL, 0, this.nx - 1.001);
    const j = clamp((z - this.z0) / CELL, 0, this.nz - 1.001);
    const [a, b] = [Math.floor(i), Math.floor(j)];
    const [f, g] = [i - a, j - b];
    const n = b * this.nx + a;
    return (this.h[n] * (1 - f) + this.h[n + 1] * f) * (1 - g) + (this.h[n + this.nx] * (1 - f) + this.h[n + this.nx + 1] * f) * g;
  }
}
