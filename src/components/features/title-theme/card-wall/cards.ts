/** The wall's cards as numbers (pure): how far each is turned, in half turns. Even = as at rest, odd = other side, one half = edge on, not to be seen. */
import { clamp, type Point } from "../kit/geometry";
import type { Rng } from "../kit/rng";

/** As many as the shader's uniform holds. */
export const MOST_CARDS = 256;
/** Edge on: the card has vanished. */
export const GONE = 0.5;

interface Turn {
  from: number;
  to: number;
  /** Seconds left to wait, then how long it takes and how far it is. */
  wait: number;
  took: number;
  t: number;
}

export interface Grid {
  left: number;
  top: number;
  /** Css px from one card to the next. */
  px: number;
  py: number;
  cols: number;
  rows: number;
}

/** Slow off, fast in the middle, a little too far, back. */
const swing = (t: number) => {
  const e = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  return e + Math.sin(Math.PI * clamp((t - 0.62) / 0.38, 0, 1)) * 0.05;
};

export class Cards {
  readonly at: Float32Array;
  private readonly home: Float32Array;
  private readonly turns = new Map<number, Turn[]>();

  /** `rests`: how the card at this place lies at rest, 0 or 1, or GONE when there is none. */
  constructor(readonly grid: Grid, rests: (col: number, row: number) => number) {
    this.home = Float32Array.from({ length: grid.cols * grid.rows }, (_, i) => rests(i % grid.cols, Math.floor(i / grid.cols)));
    this.at = this.home.slice();
  }

  center(i: number): Point {
    const { left, top, px, py, cols } = this.grid;
    return { x: left + ((i % cols) + 0.5) * px, y: top + (Math.floor(i / cols) + 0.5) * py };
  }
  isCard(i: number): boolean {
    return this.home[i] !== GONE;
  }
  /** Lies with its other side up at rest. */
  isTurned(i: number): boolean {
    return this.home[i] === 1;
  }
  busy(i: number): boolean {
    return (this.turns.get(i)?.length ?? 0) > 0;
  }
  /** The card nearest to a point. */
  near(x: number, y: number): number {
    let [best, far] = [0, Infinity];
    for (let i = 0; i < this.at.length; i++) {
      const c = this.center(i);
      const d = this.isCard(i) ? Math.hypot(c.x - x, c.y - y) : Infinity;
      if (d < far) [best, far] = [i, d];
    }
    return best;
  }
  /** Turns a card to `to` half turns from its rest, after what it already has to do, or instead of it. */
  turn(i: number, to: number, wait: number, took: number, instead = false): void {
    if (!this.isCard(i)) return;
    const list = instead ? [] : (this.turns.get(i) ?? []);
    list.push({ from: NaN, to: to + this.home[i], wait, took, t: 0 });
    this.turns.set(i, list);
  }
  /** One half turn on, there it stays for a while, then home. */
  flip(i: number, way: number, wait: number, stay: number, rng: Rng): void {
    if (this.busy(i)) return;
    this.turn(i, way, wait, 0.42 + 0.12 * rng());
    this.turn(i, way * 2, stay + 0.5 * rng(), 0.5 + 0.15 * rng());
  }

  /** Cards whose middle is within `r` of a stroke. */
  under(a: Point, b: Point, r: number): number[] {
    const [ex, ey] = [b.x - a.x, b.y - a.y];
    const long = ex * ex + ey * ey || 1;
    const out: number[] = [];
    for (let i = 0; i < this.at.length; i++) {
      if (!this.isCard(i)) continue;
      const c = this.center(i);
      const t = clamp(((c.x - a.x) * ex + (c.y - a.y) * ey) / long, 0, 1);
      if (Math.hypot(a.x + ex * t - c.x, a.y + ey * t - c.y) < r) out.push(i);
    }
    return out;
  }

  /** True while one is turning or waits to. */
  step(dt: number): boolean {
    let moves = false;
    for (const [i, list] of this.turns) {
      const now = list[0];
      now.wait -= dt;
      if (now.wait > 0) continue;
      moves = true;
      if (Number.isNaN(now.from)) now.from = this.at[i];
      now.t = Math.min(1, now.t + dt / now.took);
      this.at[i] = now.from + (now.to - now.from) * swing(now.t);
      if (now.t < 1) continue;
      this.at[i] = now.to;
      list.shift();
      if (list.length) continue;
      this.turns.delete(i);
      // Two half turns are none.
      const far = now.to - this.home[i];
      this.at[i] = Math.abs(far % 2) < 1e-6 ? this.home[i] : now.to;
    }
    return moves || this.turns.size > 0;
  }

  numbers(): number[] {
    const out = Array.from(this.at);
    while (out.length < MOST_CARDS) out.push(GONE);
    return out.slice(0, MOST_CARDS);
  }
}
