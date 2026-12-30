/** The water the hand draws (pure): its first point is where the hand is, the others lie on the way the hand came. Let go, it runs on and sinks. */
import type { Point, Rect } from "../kit/geometry";

interface Knot extends Point {
  vx: number;
  vy: number;
}

export class Rope {
  readonly points: Knot[];
  /** The way of the hand, newest first. */
  private way: Point[] = [];

  constructor(n: number, private readonly gap: number) {
    this.points = Array.from({ length: n }, () => ({ x: -999, y: -999, vx: 0, vy: 0 }));
  }

  start(p: Point): void {
    this.way = [{ ...p }];
    this.points.forEach((k) => Object.assign(k, { x: p.x, y: p.y, vx: 0, vy: 0 }));
  }

  lead(p: Point): void {
    const last = this.way[0];
    if (last && Math.hypot(p.x - last.x, p.y - last.y) < 3) return;
    this.way.unshift({ ...p });
    if (this.way.length > 220) this.way.length = 220;
  }

  /** Where the hand was `far` css px ago. */
  private ago(far: number): Point {
    let left = far;
    for (let i = 1; i < this.way.length; i++) {
      const [a, b] = [this.way[i - 1], this.way[i]];
      const long = Math.hypot(b.x - a.x, b.y - a.y);
      if (long >= left && long > 0) return { x: a.x + ((b.x - a.x) * left) / long, y: a.y + ((b.y - a.y) * left) / long };
      left -= long;
    }
    return this.way[this.way.length - 1] ?? this.points[0];
  }

  step(dt: number, held: boolean): void {
    if (dt <= 0) return;
    this.points.forEach((k, i) => {
      if (held) {
        const to = this.ago(i * this.gap);
        const near = 1 - Math.exp(-dt * (24 - i));
        const [ox, oy] = [k.x, k.y];
        k.x += (to.x - k.x) * near;
        k.y += (to.y - k.y) * near;
        k.vx += ((k.x - ox) / dt - k.vx) * 0.3;
        k.vy += ((k.y - oy) / dt - k.vy) * 0.3;
        return;
      }
      const slow = Math.exp(-dt * 3.2);
      k.vx *= slow;
      k.vy = k.vy * slow + 150 * dt;
      // Only a part of a quick hand's speed goes on in the water.
      k.x += k.vx * dt * 0.4;
      k.y += k.vy * dt * 0.6;
    });
  }

  /** A hair of a bend in every piece: three points in one line, or in one place, have no arc. */
  flat(): number[] {
    return this.points.flatMap((p, i) => [p.x + (i % 2) * 0.8, p.y + (i % 3) * 0.7]);
  }

  /** How far the whole of it is bent, radians; the sign says to which side. */
  bend(): number {
    let sum = 0;
    for (let i = 1; i < this.points.length - 1; i++) {
      const [a, b, c] = [this.points[i - 1], this.points[i], this.points[i + 1]];
      const [ux, uy, vx, vy] = [b.x - a.x, b.y - a.y, c.x - b.x, c.y - b.y];
      if (Math.hypot(ux, uy) > 8 && Math.hypot(vx, vy) > 8) sum += Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy);
    }
    return sum;
  }

  box(more: number): Rect {
    const [xs, ys] = [this.points.map((p) => p.x), this.points.map((p) => p.y)];
    const [left, top] = [Math.min(...xs) - more, Math.min(...ys) - more];
    return { left, top, width: Math.max(...xs) + more - left, height: Math.max(...ys) + more - top };
  }
}
