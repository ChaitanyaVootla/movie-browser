/** Where a hand has drawn the wet paints into each other (pure): the marks stay a moment, then the paint runs back. */
import { clamp, type Point } from "../kit/geometry";

/** As many as the shader's uniform holds. */
export const MOST_SMEARS = 16;
const HOLD_S = 0.7;
const BACK_S = 2.2;

interface Smear extends Point {
  dx: number;
  dy: number;
  age: number;
}

export class Smears {
  readonly list: Smear[] = [];

  /** `gap`: css px between two marks of one stroke, `far`: how far the paint goes with the hand at most. */
  constructor(private readonly gap: number, private readonly far: number) {}

  /** A stroke of any length: a mark every `gap`, so that a fast hand leaves one line too. */
  draw(a: Point, b: Point): void {
    const long = Math.hypot(b.x - a.x, b.y - a.y);
    if (long < 0.01) return;
    const [dx, dy] = [((b.x - a.x) / long) * this.far, ((b.y - a.y) / long) * this.far];
    const n = clamp(Math.round(long / this.gap), 1, MOST_SMEARS);
    for (let i = 1; i <= n; i++) this.mark(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n, dx, dy);
  }
  private mark(x: number, y: number, dx: number, dy: number): void {
    const near = this.list.find((s) => Math.hypot(s.x - x, s.y - y) < this.gap * 0.8);
    if (near) {
      near.dx += (dx - near.dx) * 0.3;
      near.dy += (dy - near.dy) * 0.3;
      near.age = Math.min(near.age, 0.1);
      return;
    }
    if (this.list.length >= MOST_SMEARS) this.list.shift();
    this.list.push({ x, y, dx, dy, age: 0 });
  }

  /** True while the paint still runs back. */
  step(dt: number): boolean {
    for (const s of this.list) s.age += dt;
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].age > HOLD_S + BACK_S) this.list.splice(i, 1);
    return this.list.length > 0;
  }

  numbers(): number[] {
    const out: number[] = [];
    for (const s of this.list) {
      const back = clamp((s.age - HOLD_S) / BACK_S, 0, 1);
      const now = Math.min(1, s.age / 0.08) * (1 - back * back * (3 - 2 * back));
      out.push(s.x, s.y, s.dx * now, s.dy * now);
    }
    while (out.length < MOST_SMEARS * 4) out.push(-9999, -9999, 0, 0);
    return out;
  }
}
