/**
 * The liquid as a handful of balls that melt into one another (pure). Some have a home under the title and on the arm that
 * leads to his shoulder; the others are what a hand pulled out, and crawl back. The shader draws the melted outline.
 */
import { clamp, type Point } from "../kit/geometry";

/** As many as the shader's uniform holds. */
export const MOST_BALLS = 40;

export interface Ball extends Point {
  r: number;
  /** How tall its spikes stand. */
  proud: number;
}
interface Drip extends Point {
  r: number;
  full: number;
  age: number;
  hold: number;
  vx: number;
  vy: number;
}

export class Goo {
  readonly drips: Drip[] = [];

  constructor(readonly balls: Ball[], private readonly size: number) {}

  /** Lays liquid along a line. The oldest gives way when all are in use. */
  pour(x: number, y: number, r: number, hold: number): void {
    const last = this.drips[this.drips.length - 1];
    // Scribbling on one spot makes it a little fatter, never a heap of balls.
    const same = this.drips.find((d) => d.age < d.hold && Math.hypot(d.x - x, d.y - y) < r * 0.8);
    if (same) {
      same.full = Math.min(r * 1.45, same.full + r * 0.05);
      same.age = Math.min(same.age, 0.12);
      return;
    }
    if (last && Math.hypot(last.x - x, last.y - y) < r) return;
    if (this.drips.length >= MOST_BALLS - this.balls.length) this.drips.shift();
    this.drips.push({ x, y, r: 0, full: r, age: 0, hold, vx: 0, vy: 0 });
  }

  /** Css px from the liquid's skin, negative inside; the same sum the shader draws. */
  at(x: number, y: number, k: number): number {
    let sum = 1e-20;
    for (const b of [...this.balls, ...this.drips]) if (b.r > 0.5) sum += Math.exp(-k * (Math.hypot(x - b.x, y - b.y) - b.r));
    return -Math.log(sum) / k;
  }

  nearest(p: Point): Ball {
    return this.balls.reduce((a, b) => (Math.hypot(b.x - p.x, b.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? b : a));
  }

  /** True while anything moves. */
  step(dt: number): boolean {
    for (const d of this.drips) {
      d.age += dt;
      if (d.age < d.hold) {
        d.r += (d.full - d.r) * (1 - Math.exp(-dt * 16));
        continue;
      }
      // Home it goes: slowly at first, then it lets go.
      const to = this.nearest(d);
      const [dx, dy] = [to.x - d.x, to.y - d.y];
      const far = Math.hypot(dx, dy) || 1;
      const late = d.age - d.hold;
      const speed = Math.min(620, 60 + 520 * late * late) * this.size;
      d.vx += ((dx / far) * speed - d.vx) * Math.min(1, dt * 6);
      d.vy += ((dy / far) * speed - d.vy) * Math.min(1, dt * 6);
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r = Math.min(d.r, d.full * clamp(1.15 - late * 0.42, 0, 1));
      if (far < to.r * 0.7) d.r -= dt * 90 * this.size;
    }
    for (let i = this.drips.length - 1; i >= 0; i--) if (this.drips[i].age > this.drips[i].hold && this.drips[i].r < 1) this.drips.splice(i, 1);
    return this.drips.length > 0;
  }

  /** x, y, r, spikes (0..1) of every ball, for the uniform. */
  numbers(swell: number): number[] {
    const out: number[] = [];
    for (const b of this.balls) out.push(b.x, b.y, b.r + swell, b.proud);
    for (const d of this.drips) out.push(d.x, d.y, d.r, 0.85);
    while (out.length < MOST_BALLS * 4) out.push(0, 0, 0, 0);
    return out.slice(0, MOST_BALLS * 4);
  }
}
