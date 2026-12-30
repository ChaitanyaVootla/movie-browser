/**
 * One press and what becomes of it (pure). Up to CLICK_PX away from where it began it is a click; beyond that it is a
 * stroke, however few events the browser sent, and its whole way counts, from the first point to where it was let go.
 */
import type { Point } from "../geometry";

export const CLICK_PX = 10;
/** The curve between two events is walked in pieces of about this length. */
const PIECE_PX = 14;

export interface StrokeStep {
  from: Point;
  to: Point;
  /** Of the hand, css px/s. */
  speed: number;
  /** How far this stroke has come, css px. */
  way: number;
}

export type HandMode = "still" | "stroke" | "page";

export class Hand {
  /** "still": may yet be a click. "page": a finger that went up or down, it scrolls. */
  mode: HandMode = "still";
  speed = 0;
  private way = 0;
  /** The speed of the last piece: it changes along a stroke, not between two events. */
  private pace = 0;
  private pen: Point;
  private last: Point;
  private at: number;
  private waiting: { p: Point; now: number }[] = [];

  /** `finger`: only a sideways start plays, the page keeps the others. */
  constructor(readonly start: Point, now: number, private readonly finger: boolean) {
    this.pen = this.last = start;
    this.at = now;
  }

  /** The pieces to draw now; [] while it may still be a click. */
  move(x: number, y: number, now: number): StrokeStep[] {
    if (this.mode === "page") return [];
    const p = { x, y };
    if (this.mode === "still") {
      this.waiting.push({ p, now });
      const [dx, dy] = [Math.abs(x - this.start.x), Math.abs(y - this.start.y)];
      if (Math.hypot(dx, dy) <= CLICK_PX) return [];
      if (this.finger && dy > dx) {
        this.mode = "page";
        return [];
      }
      this.mode = "stroke";
      return this.waiting.flatMap((w) => this.follow(w.p, w.now));
    }
    return this.follow(p, now);
  }

  /** Let go here: the last pieces. A `mode` that is still "still" afterwards was a click. */
  end(x: number, y: number, now: number): StrokeStep[] {
    const out = this.move(x, y, now);
    return this.mode === "stroke" ? [...out, ...this.walk(this.pen, this.last)] : out;
  }

  /** Runs through the middles between the events, with the events as its bends: no corners in a fast stroke. */
  private follow(p: Point, now: number): StrokeStep[] {
    const step = Math.hypot(p.x - this.last.x, p.y - this.last.y);
    if (step < 0.5) return [];
    // Two events may carry the same time; one that comes after a rest is not slow.
    const took = Math.min(50, Math.max(8, now - this.at)) / 1000;
    this.speed = this.way === 0 ? step / took : this.speed + (step / took - this.speed) * 0.5;
    if (this.way === 0) this.pace = this.speed;
    this.at = now;
    const middle = { x: (this.last.x + p.x) / 2, y: (this.last.y + p.y) / 2 };
    const out = this.walk(this.last, middle);
    this.last = p;
    return out;
  }

  private walk(bend: Point, to: Point): StrokeStep[] {
    const from = this.pen;
    const n = Math.max(1, Math.ceil((Math.hypot(bend.x - from.x, bend.y - from.y) + Math.hypot(to.x - bend.x, to.y - bend.y)) / PIECE_PX));
    const out: StrokeStep[] = [];
    const was = this.pace;
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      const q = (a: number, b: number, c: number) => a * (1 - t) * (1 - t) + 2 * b * t * (1 - t) + c * t * t;
      const p = { x: q(from.x, bend.x, to.x), y: q(from.y, bend.y, to.y) };
      this.way += Math.hypot(p.x - this.pen.x, p.y - this.pen.y);
      out.push({ from: this.pen, to: p, speed: (this.pace = was + (this.speed - was) * t), way: this.way });
      this.pen = p;
    }
    return out;
  }
}
