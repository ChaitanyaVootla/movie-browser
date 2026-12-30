/** Pure: a chalk line and the seam that is sewn along it. All lengths in css px. */
import type { Point, Spring } from "../kit";

export interface Going extends Point {
  tx: number;
  ty: number;
}
/** A line drawn by hand: evenly spaced points, straight on beyond both ends. */
export class Path {
  readonly points: Point[] = [];
  private readonly far: number[] = [];
  private last: Point | null = null;

  static of(points: readonly Point[]): Path {
    const p = new Path();
    points.forEach((q) => p.add(q.x, q.y, 1));
    return p;
  }
  get length(): number {
    return this.far[this.far.length - 1] ?? 0;
  }
  /** `follow` below 1 takes the tremble out of a hand. */
  add(x: number, y: number, follow = 0.62): void {
    const l = this.last;
    this.last = l ? { x: l.x + (x - l.x) * follow, y: l.y + (y - l.y) * follow } : { x, y };
    const end = this.points[this.points.length - 1];
    if (!end) {
      this.points.push(this.last);
      this.far.push(0);
      return;
    }
    const [dx, dy] = [this.last.x - end.x, this.last.y - end.y];
    const d = Math.hypot(dx, dy);
    const n = Math.floor(d / 5);
    for (let k = 1; k <= n; k++) {
      this.points.push({ x: end.x + (dx * k * 5) / d, y: end.y + (dy * k * 5) / d });
      this.far.push(this.length + 5);
    }
  }
  at(s: number): Going {
    const n = this.points.length;
    if (n < 2) return { ...(this.points[0] ?? { x: 0, y: 0 }), tx: 1, ty: 0 };
    const k = Math.max(0, Math.min(n - 2, Math.floor(s / 5)));
    const [a, b] = [this.points[k], this.points[k + 1]];
    // The way it goes is taken over a few points, so that the thread does not jump at every one of them.
    const [c, d] = [this.points[Math.max(0, k - 2)], this.points[Math.min(n - 1, k + 3)]];
    const l = Math.hypot(d.x - c.x, d.y - c.y) || 1;
    const [tx, ty] = [(d.x - c.x) / l, (d.y - c.y) / l];
    if (s < 0) return { x: a.x + tx * s, y: a.y + ty * s, tx, ty };
    const over = s - this.length;
    if (over > 0) return { x: b.x + tx * over, y: b.y + ty * over, tx, ty };
    const f = s / 5 - k;
    return { x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, tx, ty };
  }
}

export interface Seam {
  path: Path;
  /** How far the thread has come, how far it has been pulled out again (from the end), and whether the line is whole. */
  sewn: number;
  open: number;
  whole: boolean;
  /** How tight the thread is, 0 = as sewn. */
  gather: Spring;
  chalk: number;
  /** Seconds since it was done; it goes when it is no longer needed. */
  age: number;
  leaving: boolean;
  there: number;
  /** Its own first line lies where it may stay. */
  own: boolean;
}
export const newSeam = (path: Path): Seam => ({ path, sewn: -1e6, open: Infinity, whole: false, gather: { x: 0, v: 0 }, chalk: 1, age: 0, leaving: false, there: 1, own: false });

export interface Measure {
  stitch: number;
  step: number;
}
export const measureFor = (u: number): Measure => ({ stitch: 17 * Math.max(u, 0.78), step: 26 * Math.max(u, 0.78) });
/** Where stitch `k` comes out of the cloth. */
export const holeOf = (m: Measure, k: number): number => k * m.step + (m.step - m.stitch) / 2;
/** How many whole stitches a line of this length takes. */
export const stitchesIn = (m: Measure, length: number): number => Math.max(1, Math.floor((length - (m.step - m.stitch) / 2 - m.stitch) / m.step) + 1);
export const lastHole = (m: Measure, length: number): number => holeOf(m, stitchesIn(m, length) - 1) + m.stitch;
