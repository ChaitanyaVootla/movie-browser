/**
 * What hands leave on a surface (pure): one coarse grid of heights in css px, below 0 pressed in, above 0 heaped up.
 * The shader reads it smoothly; `at` reads the same thing for the play.
 */
import { clamp } from "../geometry";

/** Numbers a cell has: height, how freshly touched (1..0), and which way it was stroked (x, y, up to 1 long). */
export const CHANNELS = 4;
/** Healing is worked out this often, s: nobody sees finer steps. */
export const HEAL_STEP = 0.06;

export interface CellBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export class Field {
  readonly cell: number;
  readonly cols: number;
  readonly rows: number;
  readonly data: Float32Array<ArrayBuffer>;
  /** The cells that are not level; null = all is level. */
  used: CellBox | null = null;
  /** Rows the graphics card has not seen yet. */
  dirty: { from: number; to: number } | null = null;
  private owed = 0;
  /** The deepest mark so far: healing goes by it. */
  private most = 0;

  /** `heal`: seconds until a mark is gone, 0 = it stays. `rim`: how high the lip beside a groove is, as a share of its depth. */
  constructor(width: number, height: number, private readonly heal: number, private readonly rim: number) {
    this.cell = clamp(width / 360, 3, 5.5);
    this.cols = Math.ceil(width / this.cell);
    this.rows = Math.ceil(height / this.cell);
    this.data = new Float32Array(this.cols * this.rows * CHANNELS);
  }

  press(x: number, y: number, r: number, depth: number): void {
    this.stroke(x, y, x, y, r, depth);
  }

  /** A groove from a to b, `r` half wide. Each piece of a stroke overlaps the last one without a seam. */
  stroke(ax: number, ay: number, bx: number, by: number, r: number, depth: number): void {
    this.most = Math.max(this.most, Math.abs(depth));
    const { cell, cols, rows, data } = this;
    const reach = r * 2.1;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach) / cell));
    const y0 = Math.max(0, Math.floor((Math.min(ay, by) - reach) / cell));
    const x1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + reach) / cell));
    const y1 = Math.min(rows - 1, Math.ceil((Math.max(ay, by) + reach) / cell));
    if (x1 < x0 || y1 < y0) return;
    const [ex, ey] = [bx - ax, by - ay];
    const long = Math.hypot(ex, ey);
    const [ux, uy] = long > 0.01 ? [ex / long, ey / long] : [0, 0];
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const [px, py] = [(i + 0.5) * cell - ax, (j + 0.5) * cell - ay];
        const along = clamp(px * ux + py * uy, 0, long);
        const d = Math.hypot(px - ux * along, py - uy * along) / r;
        if (d >= 2.1) continue;
        const o = (j * cols + i) * CHANNELS;
        if (d < 1) {
          const k = 1 - d * d;
          data[o] = Math.min(data[o], -depth * k);
          data[o + 1] = 1;
          if (long > 0.01) {
            const much = Math.min(1, k * 1.6);
            data[o + 2] += (ux - data[o + 2]) * much;
            data[o + 3] += (uy - data[o + 3]) * much;
          }
        } else {
          // The lip; a groove that is already there stays open.
          const k = (d - 1) / 0.36;
          if (data[o] >= 0) data[o] = Math.max(data[o], this.rim * depth * k * Math.exp(1 - k));
          data[o + 1] = Math.max(data[o + 1], 1 - (d - 1) / 1.1);
        }
      }
    }
    const u = this.used;
    this.used = u ? { x0: Math.min(u.x0, x0), y0: Math.min(u.y0, y0), x1: Math.max(u.x1, x1), y1: Math.max(u.y1, y1) } : { x0, y0, x1, y1 };
    this.touch(y0, y1);
  }

  /** Height at a point of the layer, css px. */
  at(x: number, y: number): number {
    if (!this.used) return 0;
    const [gx, gy] = [clamp(x / this.cell - 0.5, 0, this.cols - 1.001), clamp(y / this.cell - 0.5, 0, this.rows - 1.001)];
    const [i, j] = [Math.floor(gx), Math.floor(gy)];
    const [fx, fy] = [gx - i, gy - j];
    const v = (a: number, b: number) => this.data[((j + b) * this.cols + i + a) * CHANNELS];
    return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
  }

  /** Heals by `dt` s. True while something is not level and still changes. */
  step(dt: number): boolean {
    const u = this.used;
    if (!u) return false;
    this.owed += dt;
    if (this.owed < HEAL_STEP) return true;
    const t = this.owed;
    this.owed = 0;
    const { data, cols } = this;
    // It fills up at an even pace, so a deep mark is seen for most of the time; shallow ones go first.
    const keep = this.heal > 0 ? Math.exp((-1.2 * t) / this.heal) : 1;
    const less = this.heal > 0 ? (0.5 * this.most * t) / this.heal : 0;
    const dry = Math.exp(-t / 0.8);
    let [x0, y0, x1, y1] = [Infinity, Infinity, -1, -1];
    let changes = false;
    for (let j = u.y0; j <= u.y1; j++) {
      for (let i = u.x0; i <= u.x1; i++) {
        const o = (j * cols + i) * CHANNELS;
        const h = data[o] * keep;
        data[o] = Math.abs(h) <= less ? 0 : h - Math.sign(h) * less;
        data[o + 1] = data[o + 1] < 0.01 ? 0 : data[o + 1] * dry;
        if (this.heal > 0) {
          const long = Math.hypot(data[o + 2], data[o + 3]);
          const left = long > 0 ? Math.max(0, 1 - t / this.heal / long) : 0;
          data[o + 2] *= left;
          data[o + 3] *= left;
        }
        if (data[o] === 0 && data[o + 1] === 0 && data[o + 2] === 0 && data[o + 3] === 0) continue;
        if (keep < 1 || data[o + 1] > 0) changes = true;
        if (i < x0) x0 = i;
        if (i > x1) x1 = i;
        if (j < y0) y0 = j;
        if (j > y1) y1 = j;
      }
    }
    this.touch(u.y0, u.y1);
    this.used = x1 < 0 ? null : { x0, y0, x1, y1 };
    return changes;
  }

  private touch(from: number, to: number): void {
    const d = this.dirty;
    this.dirty = d ? { from: Math.min(d.from, from), to: Math.max(d.to, to) } : { from, to };
  }
}
