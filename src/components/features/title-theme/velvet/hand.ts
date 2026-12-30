/** A hand's way over the pile, cut into pieces that meet without a seam. Css px where the cloth hangs at rest; draws nothing. */

/** One piece: from (x0, y0) to (x1, y1), its direction at both ends, how wide and how hard the hand lies there, how far along the stroke it starts, and until when it stays. */
export interface Stroke {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  ax: number;
  ay: number;
  bx: number;
  by: number;
  r0: number;
  r1: number;
  f0: number;
  f1: number;
  along: number;
  until: number;
}
/** The numbers of a piece in the order the brush reads them. */
export const STROKE = 14;
export const numbersOf = (k: Stroke): number[] => [k.x0, k.y0, k.x1, k.y1, k.ax, k.ay, k.bx, k.by, k.r0, k.r1, k.f0, k.f1, k.along, k.until];

/** How the hand lies on the cloth: a slow one wide and firm, a quick one narrow and light. */
export interface Hand {
  slow: { r: number; force: number };
  quick: { r: number; force: number };
  until: number;
}
/** Px per s from which a hand counts as slow, and as quick. */
const PACE = [180, 1700] as const;
/** A stroke swells to its full width over this way. */
const SWELL = 38;
const PIECE = 11;

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const mix = (a: number, b: number, u: number) => a + (b - a) * u;
interface Point {
  x: number;
  y: number;
}

export class Trail {
  /** From where the pile is laid for good to the hand itself: drawn anew every frame, laid when the hand is lifted. */
  live: Stroke | null = null;
  private path: Point[] = [];
  /** Where the last piece ended: its place, direction, width, force. */
  private end: (Point & { dx: number; dy: number; r: number; f: number }) | null = null;
  private along = 0;
  private r = 0;
  private f = 0;

  constructor(private readonly lay: (k: Stroke) => void) {}

  get length(): number {
    return this.along;
  }
  /** The hand is at (x, y) and moves at `pace` px per s. */
  go(x: number, y: number, pace: number, hand: Hand): void {
    const { path } = this;
    const last = path[path.length - 1];
    if (last && Math.hypot(x - last.x, y - last.y) < 3) return;
    const before = path[path.length - 2];
    // Rubbed back and forth: the hand turns round and lays the pile anew.
    if (last && before && this.end) {
      const [ux, uy, vx, vy] = [last.x - before.x, last.y - before.y, x - last.x, y - last.y];
      if (ux * vx + uy * vy < -0.35 * Math.hypot(ux, uy) * Math.hypot(vx, vy)) {
        this.lift();
        this.path.push(last);
      }
    }
    const quick = clamp((pace - PACE[0]) / (PACE[1] - PACE[0]), 0, 1) ** 0.75;
    const goal = { r: mix(hand.slow.r, hand.quick.r, quick), f: mix(hand.slow.force, hand.quick.force, quick) };
    if (!last) [this.r, this.f] = [goal.r, goal.f];
    this.path.push({ x, y });
    if (this.path.length > 3) this.path.shift();
    if (this.path.length < 2) return;
    this.curve(goal, hand.until);
  }
  /** Lifted: the last piece runs out to nothing. */
  lift(): void {
    if (this.live) this.lay(this.live);
    this.live = this.end = null;
    this.path = [];
    this.along = 0;
  }

  /** From the middle of the last way to the middle of this one, bent round the point between: writing looks written. */
  private curve(goal: { r: number; f: number }, until: number): void {
    const p = this.path;
    const [a, b, c] = p.length === 3 ? p : [p[0], p[0], p[1]];
    const from = this.end ?? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    const to = { x: (b.x + c.x) / 2, y: (b.y + c.y) / 2 };
    const parts = clamp(Math.ceil((Math.hypot(b.x - from.x, b.y - from.y) + Math.hypot(to.x - b.x, to.y - b.y)) / PIECE), 1, 14);
    for (let i = 0; i <= parts; i++) {
      const u = i / parts;
      const x = from.x * (1 - u) ** 2 + 2 * b.x * u * (1 - u) + to.x * u * u;
      const y = from.y * (1 - u) ** 2 + 2 * b.y * u * (1 - u) + to.y * u * u;
      let [dx, dy] = [(b.x - from.x) * (1 - u) + (to.x - b.x) * u, (b.y - from.y) * (1 - u) + (to.y - b.y) * u];
      const l = Math.hypot(dx, dy) || 1;
      [dx, dy] = [dx / l, dy / l];
      const { end } = this;
      if (!end) {
        this.end = { x, y, dx, dy, r: this.r * 0.5, f: 0 };
        continue;
      }
      if (i === 0) continue;
      const long = Math.hypot(x - end.x, y - end.y);
      if (long < 0.05) continue;
      const near = 1 - Math.exp(-long / 42);
      this.r += (goal.r - this.r) * near;
      this.f += (goal.f - this.f) * near;
      const s = clamp((this.along + long) / SWELL, 0, 1);
      const next = { x, y, dx, dy, r: this.r * (0.5 + 0.5 * s), f: this.f * s * (2 - s) };
      this.lay({ x0: end.x, y0: end.y, x1: x, y1: y, ax: end.dx, ay: end.dy, bx: dx, by: dy, r0: end.r, r1: next.r, f0: end.f, f1: next.f, along: this.along, until });
      this.along += long;
      this.end = next;
    }
    const { end } = this;
    if (!end) return;
    // Under the hand itself, and a little before it: there the pile only begins to lie down.
    const [hx, hy] = [c.x - end.x, c.y - end.y];
    const l = Math.hypot(hx, hy);
    const [dx, dy] = l > 0.5 ? [hx / l, hy / l] : [end.dx, end.dy];
    const far = l + end.r * 0.8;
    this.live = { x0: end.x, y0: end.y, x1: end.x + dx * far, y1: end.y + dy * far, ax: end.dx, ay: end.dy, bx: dx, by: dy, r0: end.r, r1: end.r * 0.55, f0: end.f, f1: 0, along: this.along, until };
  }
}
