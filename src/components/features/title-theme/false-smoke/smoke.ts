/**
 * Smoke on a coarse grid (pure): it flows, it is pushed, it comes back. Besides how thick it is, every cell knows from how far
 * its smoke has drifted; the shader looks its fine structure up there, so the detail is carried along and curls with the flow.
 */
import { clamp } from "../kit/geometry";

const SOLVE = 10;

export class Smoke {
  readonly cell: number;
  readonly cols: number;
  readonly rows: number;
  /** Speed, css px a second. */
  u: Float32Array;
  v: Float32Array;
  /** How thick, 0 .. about 1.4. */
  thick: Float32Array;
  /** Where the smoke here came from, css px from here. */
  dx: Float32Array;
  dy: Float32Array;
  /** How far the picture itself has turned to smoke, 0..1. */
  veil: Float32Array;
  private spare: Float32Array;
  private readonly p: Float32Array;
  private readonly div: Float32Array;
  private readonly rest: Float32Array;
  private readonly wall: Uint8Array;
  private t = 0;

  /** `rest`: how thick it lies there when nobody touches it; `closed`: where it cannot flow (people). */
  constructor(width: number, height: number, rest: (x: number, y: number) => number, closed: (x: number, y: number) => boolean) {
    this.cell = Math.max(9, width / 104);
    this.cols = Math.ceil(width / this.cell) + 1;
    this.rows = Math.ceil(height / this.cell) + 1;
    const n = this.cols * this.rows;
    [this.u, this.v, this.thick, this.dx, this.dy, this.veil, this.spare, this.p, this.div, this.rest] = Array.from({ length: 10 }, () => new Float32Array(n));
    this.wall = new Uint8Array(n);
    this.each((o, x, y) => {
      this.wall[o] = closed(x, y) ? 1 : 0;
      this.rest[o] = this.wall[o] ? 0 : rest(x, y);
    });
    this.thick.set(this.rest);
  }

  each(fn: (o: number, x: number, y: number) => void): void {
    for (let j = 0, o = 0; j < this.rows; j++) for (let i = 0; i < this.cols; i++, o++) fn(o, (i + 0.5) * this.cell, (j + 0.5) * this.cell);
  }

  /** Everything in a circle, with `k` 1 in its middle and 0 at its edge. */
  round(x: number, y: number, r: number, fn: (o: number, k: number, dx: number, dy: number) => void): void {
    const { cell, cols, rows } = this;
    const [x0, x1] = [clamp(Math.floor((x - r) / cell), 0, cols - 1), clamp(Math.ceil((x + r) / cell), 0, cols - 1)];
    const [y0, y1] = [clamp(Math.floor((y - r) / cell), 0, rows - 1), clamp(Math.ceil((y + r) / cell), 0, rows - 1)];
    for (let j = y0; j <= y1; j++)
      for (let i = x0; i <= x1; i++) {
        const [ax, ay] = [(i + 0.5) * cell - x, (j + 0.5) * cell - y];
        const k = 1 - Math.hypot(ax, ay) / r;
        if (k > 0) fn(j * cols + i, k * k * (3 - 2 * k), ax, ay);
      }
  }

  private carry(a: Float32Array, dt: number, own?: Float32Array): Float32Array {
    const { cols, rows, cell, u, v } = this;
    const out = this.spare;
    const k = dt / cell;
    for (let j = 0, o = 0; j < rows; j++)
      for (let i = 0; i < cols; i++, o++) {
        const x = clamp(i - u[o] * k, 0, cols - 1.001);
        const y = clamp(j - v[o] * k, 0, rows - 1.001);
        const [xi, yi] = [x | 0, y | 0];
        const [fx, fy] = [x - xi, y - yi];
        const q = yi * cols + xi;
        out[o] = (a[q] * (1 - fx) + a[q + 1] * fx) * (1 - fy) + (a[q + cols] * (1 - fx) + a[q + cols + 1] * fx) * fy - (own ? own[o] * dt : 0);
      }
    this.spare = a;
    return out;
  }

  /** `stir`: how strongly the air rolls by itself; `back`: seconds until it lies as at rest again. */
  step(dt: number, stir: number, back: number, veilBack: number): void {
    const { cols, rows, u, v, thick, wall, p, div } = this;
    this.t += dt;
    const drag = Math.exp(-dt * 0.9);
    const s = this.cell / 150;
    // Slow rolls in the air: the turn of a moving landscape, so nothing piles up.
    for (let j = 0, o = 0; j < rows; j++)
      for (let i = 0; i < cols; i++, o++) {
        const [x, y] = [i * s, j * s];
        u[o] = u[o] * drag + stir * dt * (Math.cos(y * 1.9 + this.t * 0.31 + Math.sin(x * 1.1)) + 0.7 * Math.cos(y * 3.7 - x * 1.3 - this.t * 0.5));
        v[o] = v[o] * drag + stir * dt * (Math.sin(x * 1.7 - this.t * 0.27 + Math.cos(y * 1.3)) + 0.7 * Math.sin(x * 3.1 + y * 0.9 + this.t * 0.43)) - thick[o] * 9 * dt;
        if (wall[o]) u[o] = v[o] = 0;
      }
    // No smoke is lost or made by the flow.
    p.fill(0);
    for (let j = 1; j < rows - 1; j++) for (let i = 1, o = j * cols + 1; i < cols - 1; i++, o++) div[o] = 0.5 * (u[o + 1] - u[o - 1] + v[o + cols] - v[o - cols]);
    for (let n = 0; n < SOLVE; n++)
      for (let j = 1; j < rows - 1; j++) for (let i = 1, o = j * cols + 1; i < cols - 1; i++, o++) p[o] = (p[o - 1] + p[o + 1] + p[o - cols] + p[o + cols] - div[o]) * 0.25;
    for (let j = 1; j < rows - 1; j++)
      for (let i = 1, o = j * cols + 1; i < cols - 1; i++, o++) {
        u[o] -= 0.5 * (p[o + 1] - p[o - 1]) * 2;
        v[o] -= 0.5 * (p[o + cols] - p[o - cols]) * 2;
      }
    this.thick = this.carry(thick, dt);
    this.veil = this.carry(this.veil, dt);
    this.dx = this.carry(this.dx, dt, u);
    this.dy = this.carry(this.dy, dt, v);
    this.u = this.carry(u, dt);
    this.v = this.carry(v, dt);
    const { rest } = this;
    const [a, b, c] = [1 - Math.exp(-dt / back), Math.exp(-dt / 1.05), Math.exp(-dt / veilBack)];
    for (let o = 0; o < this.thick.length; o++) {
      this.thick[o] += (rest[o] - this.thick[o]) * a;
      this.dx[o] *= b;
      this.dy[o] *= b;
      this.veil[o] = this.veil[o] * c < 0.004 ? 0 : this.veil[o] * c;
    }
  }
}
