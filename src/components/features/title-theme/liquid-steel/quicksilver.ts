/**
 * Metal that is liquid (pure): waves that run over a pool, and how far the standing metal has been pushed aside. It
 * lives in the surface's own field, so the shader reads it smoothly: 0 height in css px, 2 and 3 the push in shares of PULL.
 */
import { clamp } from "../kit/geometry";
import { CHANNELS, type Field } from "../kit/surface/field";

/** A push of 1 moves the metal this far, css px (times the title's size). */
export const PULL = 38;
const STEP = 1 / 120;
/** Css px/s. */
const WAVE_SPEED = 250;
/** How fast pushed metal comes back, and how little it swings. */
const SPRING = 10.5;
const SWING = 0.34;
const LEVEL = 0.05;

export class Quicksilver {
  private readonly v: Float32Array;
  private readonly x0: number;
  private readonly x1: number;
  private readonly y0: number;
  private readonly y1: number;
  private owed = 0;
  private awake = false;

  /** `box`: the part of the hero that is metal; `level`: the pool's far shore, waves die quickly above it. */
  constructor(private readonly field: Field, box: { left: number; top: number; right: number; bottom: number }, private readonly level: number) {
    const { cell, cols, rows } = field;
    this.v = new Float32Array(cols * rows * 3);
    this.x0 = clamp(Math.floor(box.left / cell), 1, cols - 2);
    this.x1 = clamp(Math.ceil(box.right / cell), this.x0, cols - 2);
    this.y0 = clamp(Math.floor(box.top / cell), 1, rows - 2);
    this.y1 = clamp(Math.ceil(box.bottom / cell), this.y0, rows - 2);
  }

  /** Runs over all cells within `r` of the line a to b with how near they are, 1..0. */
  private near(ax: number, ay: number, bx: number, by: number, r: number, run: (o: number, i: number, k: number, dx: number, dy: number) => void): void {
    const { cell, cols } = this.field;
    const [ex, ey] = [bx - ax, by - ay];
    const long = Math.hypot(ex, ey);
    const [ux, uy] = long > 0.01 ? [ex / long, ey / long] : [0, 0];
    const from = (a: number, b: number, least: number) => Math.max(least, Math.floor((Math.min(a, b) - r) / cell));
    const to = (a: number, b: number, most: number) => Math.min(most, Math.ceil((Math.max(a, b) + r) / cell));
    for (let j = from(ay, by, this.y0); j <= to(ay, by, this.y1); j++) {
      for (let i = from(ax, bx, this.x0); i <= to(ax, bx, this.x1); i++) {
        const [px, py] = [(i + 0.5) * cell - ax, (j + 0.5) * cell - ay];
        const along = clamp(px * ux + py * uy, 0, long);
        const [dx, dy] = [px - ux * along, py - uy * along];
        const d = Math.hypot(dx, dy) / r;
        if (d >= 1) continue;
        const c = j * cols + i;
        run(c * CHANNELS, c * 3, (1 - d * d) ** 2, dx, dy);
      }
    }
    this.awake = true;
  }

  /** The hand goes from a to b: it takes the metal along and leaves a furrow. */
  hand(ax: number, ay: number, bx: number, by: number, r: number, push: number, dent: number): void {
    const long = Math.hypot(bx - ax, by - ay) || 1;
    const [ux, uy] = [(bx - ax) / long, (by - ay) / long];
    const { data } = this.field;
    this.near(ax, ay, bx, by, r, (o, _i, k) => {
      const m = Math.min(1, k * 1.5);
      data[o] += (Math.min(data[o], -dent) - data[o]) * m * 0.6;
      data[o + 2] += (ux * push - data[o + 2]) * m * 0.55;
      data[o + 3] += (uy * push - data[o + 3]) * m * 0.55;
    });
  }

  /** Something falls in (`much` below 0: a hollow) or wells up; `apart` drives the standing metal away from there. */
  splash(x: number, y: number, r: number, much: number, apart = 0): void {
    const { data } = this.field;
    this.near(x, y, x, y, r, (o, i, k, dx, dy) => {
      data[o] += much * k;
      const d = Math.hypot(dx, dy) || 1;
      this.v[i + 1] += ((apart * dx) / d) * k * 9;
      this.v[i + 2] += ((apart * dy) / d) * k * 9;
    });
  }

  /** True while it moves. */
  step(dt: number): boolean {
    if (!this.awake) return false;
    this.owed = Math.min(0.05, this.owed + dt);
    let most = 0;
    while (this.owed >= STEP) {
      this.owed -= STEP;
      most = this.once();
    }
    const { field } = this;
    if (most > 0 && most < LEVEL) {
      for (let j = this.y0; j <= this.y1; j++) {
        for (let i = this.x0; i <= this.x1; i++) {
          const c = j * field.cols + i;
          field.data[c * CHANNELS] = field.data[c * CHANNELS + 2] = field.data[c * CHANNELS + 3] = 0;
          this.v[c * 3] = this.v[c * 3 + 1] = this.v[c * 3 + 2] = 0;
        }
      }
      this.awake = false;
    }
    field.used = { x0: this.x0, y0: this.y0, x1: this.x1, y1: this.y1 };
    field.dirty = { from: this.y0, to: this.y1 };
    return this.awake;
  }

  private once(): number {
    const { cell, cols, data } = this.field;
    const { v, x0, x1, y0, y1 } = this;
    const c2 = (WAVE_SPEED / cell) ** 2 * STEP;
    const row = cols * CHANNELS;
    const shore = this.level / cell;
    let most = 0;
    for (let j = y0; j <= y1; j++) {
      const calm = Math.exp(-STEP * (j < shore ? 5.5 : 1.5));
      for (let i = x0; i <= x1; i++) {
        const o = (j * cols + i) * CHANNELS;
        const p = (j * cols + i) * 3;
        const h = data[o];
        const [l, r] = [i > x0 ? data[o - CHANNELS] : h, i < x1 ? data[o + CHANNELS] : h];
        const [u, d] = [j > y0 ? data[o - row] : h, j < y1 ? data[o + row] : h];
        v[p] = (v[p] + (l + r + u + d - 4 * h) * c2 - h * 7 * STEP) * calm;
        for (let a = 1; a < 3; a++) {
          const s = data[o + 1 + a];
          const lean = data[o + 1 + a - CHANNELS] + data[o + 1 + a + CHANNELS] + data[o + 1 + a - row] + data[o + 1 + a + row] - 4 * s;
          v[p + a] += (-SPRING * SPRING * s - 2 * SWING * SPRING * v[p + a] + lean * 160) * STEP;
        }
      }
    }
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const o = (j * cols + i) * CHANNELS;
        const p = (j * cols + i) * 3;
        const h = (data[o] = clamp(data[o] + v[p] * STEP, -26, 26));
        const x = (data[o + 2] = clamp(data[o + 2] + v[p + 1] * STEP, -1.3, 1.3));
        const y = (data[o + 3] = clamp(data[o + 3] + v[p + 2] * STEP, -1.3, 1.3));
        most = Math.max(most, Math.abs(h), Math.abs(v[p]) * 0.03, Math.abs(x) * 12, Math.abs(y) * 12, Math.abs(v[p + 1]), Math.abs(v[p + 2]));
      }
    }
    return Math.max(most, 1e-6);
  }
}
