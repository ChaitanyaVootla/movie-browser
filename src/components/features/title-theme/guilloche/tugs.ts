/** Where a hand has pulled the engraved lines aside (pure): each tug swings back like a plucked string. */
import type { Point } from "../kit/geometry";

/** As many as the shader's uniform holds. */
export const MOST_TUGS = 16;
/** Seconds until a tug has come to rest. */
const REST_S = 2.6;
/** It stays under the hand this long before it is let go. */
const HOLD_S = 0.07;

interface Tug extends Point {
  dx: number;
  dy: number;
  age: number;
}

export class Tugs {
  readonly list: Tug[] = [];

  /** `gap`: css px between two tugs of one stroke. */
  constructor(private readonly gap: number) {}

  pull(from: Point, to: Point, far: number): void {
    const long = Math.hypot(to.x - from.x, to.y - from.y);
    if (long < 0.01) return;
    const [dx, dy] = [((to.x - from.x) / long) * far, ((to.y - from.y) / long) * far];
    const near = this.list.find((t) => Math.hypot(t.x - to.x, t.y - to.y) < this.gap);
    if (near) {
      // Again on the same spot: it follows the hand, it does not add up.
      near.dx += (dx - near.dx) * 0.35;
      near.dy += (dy - near.dy) * 0.35;
      near.age = Math.min(near.age, HOLD_S);
      return;
    }
    if (this.list.length >= MOST_TUGS) this.list.shift();
    this.list.push({ x: to.x, y: to.y, dx, dy, age: 0 });
  }

  /** True while one still swings. */
  step(dt: number): boolean {
    for (const t of this.list) t.age += dt;
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].age > REST_S) this.list.splice(i, 1);
    return this.list.length > 0;
  }

  /** x, y and how far the lines are pulled there, for the uniform. */
  numbers(): number[] {
    const out: number[] = [];
    for (const t of this.list) {
      const late = Math.max(0, t.age - HOLD_S);
      const now = Math.min(1, t.age / HOLD_S) * Math.exp(-late * 1.9) * Math.cos(late * 12) * Math.min(1, (REST_S - t.age) * 4);
      out.push(t.x, t.y, t.dx * now, t.dy * now);
    }
    while (out.length < MOST_TUGS * 4) out.push(-9999, -9999, 0, 0);
    return out;
  }
}
