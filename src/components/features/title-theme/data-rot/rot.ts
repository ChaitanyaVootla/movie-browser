/** Data rot: what is broken, since when, and how it comes right. The picture itself is kept by the view. Pure. */
import type { PointerSample } from "../kit";
import { clamp, smoothstep } from "../kit/geometry";
import type { Rng } from "../kit/rng";
import { Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import type { Player } from "../corn-rows/run-own";
import type { RotScene } from "./layout";

/** One thing done to the kept picture. `kind` 0: blocks slide by dx, dy; 1: a patch goes bad; 2: whole rows slide. */
export interface Op {
  kind: 0 | 1 | 2;
  x: number;
  y: number;
  dx: number;
  dy: number;
  wide: number;
  seed: number;
}

/** Seconds after the last harm until the last block is right again (the shader mends each in its own time before it). */
export const MENDED = 3.6;
const MOST_OPS = 5;

export class Rot implements Player {
  ops: Op[] = [];
  /** Seconds since the last harm; Infinity: nothing is broken. */
  since = Infinity;
  /** 1: the dark's edge is torn, as at rest. 0: whole. */
  torn = 1;
  /** 0..1: the picture falls into large blocks. */
  coarse = 0;
  /** The clean line, css px from the left; what lies left of it is whole. -1: there is none. */
  line = -1;
  /** The title's rows jump: how far, where. */
  kick = 0;
  kickAt = { x: 0, y: 0 };
  /** Counts up while things run: other blocks jump. */
  tick = 0;
  private readonly time = new Timeline();
  private flow = 0;
  private due = 0;
  private busyUntil = 0;
  private clock = 0;

  constructor(private readonly s: RotScene, private readonly rng: Rng) {}

  private harm(op: Omit<Op, "seed">): void {
    if (this.ops.length < MOST_OPS) this.ops.push({ ...op, seed: Math.floor(this.rng() * 900) });
    this.since = 0;
  }
  private jolt(x: number, y: number, by: number): void {
    const { ink } = this.s;
    const away = Math.hypot(Math.max(ink.left - x, 0, x - ink.left - ink.width), Math.max(ink.top - y, 0, y - ink.top - ink.height));
    const near = 1 - smoothstep(0, 130, away);
    if (near <= 0 || Math.abs(by) * near < Math.abs(this.kick)) return;
    this.kick = clamp(by * near, -26, 26);
    this.kickAt = { x, y };
  }

  /** The dark goes on running for a while. */
  alone(_turn: number): void {
    this.flow = 2.3;
  }

  click(go: Go, x: number, y: number): void {
    const side = this.rng() < 0.5 ? -1 : 1;
    if (go === 1) {
      this.harm({ kind: 1, x, y, dx: 0, dy: 0, wide: this.s.phone ? 78 : 118 });
      this.jolt(x, y, 20 * side);
      for (let i = 0; i < 5; i++) this.time.after(0.09 + i * 0.07, () => this.harm({ kind: 0, x, y, dx: side * (20 - i * 3), dy: 0, wide: this.s.phone ? 78 : 125 }));
    } else if (go === 2) {
      // A tear through the whole picture: the rows go to both sides, the colours come after.
      this.harm({ kind: 1, x, y, dx: 0, dy: 0, wide: this.s.phone ? 60 : 84 });
      this.jolt(x, y, 26 * side);
      for (let i = 0; i < 9; i++) this.time.after(i * 0.05, () => this.harm({ kind: 2, x, y, dx: side * (30 - i * 2.4), dy: 0, wide: this.s.phone ? 60 : 92 }));
      this.time.after(0.75, () => this.harm({ kind: 1, x: x + side * 190, y: y - 24, dx: 0, dy: 0, wide: 70 }));
    } else this.collapse();
  }

  private collapse(): void {
    if (this.clock < this.busyUntil) return;
    this.busyUntil = this.clock + 9.2;
    this.flow = 0;
    this.jolt(this.s.ink.left + this.s.ink.width / 2, this.s.ink.top + this.s.ink.height / 2, 18);
    this.time.over(1.15, (k) => { this.coarse = k; });
    this.time.after(1.2, () => { this.torn = 0; });
    this.time.over(2.1, (k) => { this.line = k * (this.s.width + 60); }, 2);
    this.time.after(4.15, () => { [this.coarse, this.line, this.since, this.ops] = [0, -1, Infinity, []]; });
    this.time.over(1.5, (k) => { this.torn = k; }, 7);
    this.time.after(7.2, () => { this.flow = Math.max(this.flow, 1.4); });
  }

  stroke(step: StrokeStep): void {
    const [dx, dy] = [step.to.x - step.from.x, step.to.y - step.from.y];
    const wide = (this.s.phone ? 40 : 56) + Math.min(46, step.speed * 0.03);
    this.harm({ kind: 0, x: step.to.x, y: step.to.y, dx: clamp(dx * 1.1, -90, 90), dy: clamp(dy * 1.1, -60, 60), wide });
    this.jolt(step.to.x, step.to.y, clamp(dx * 0.7, -16, 16));
  }

  hover(_p: PointerSample): boolean {
    return false;
  }

  step(dt: number, clock: number): boolean {
    this.clock = clock;
    this.time.step(clock);
    this.tick = Math.floor(clock * 14);
    if (this.flow > 0) {
      this.flow = Math.max(0, this.flow - dt);
      this.due -= dt;
      if (this.due <= 0 && dt > 0) {
        this.due = 1 / 30;
        const speed = Math.sin(Math.PI * clamp(this.flow / 2.3, 0.06, 0.94));
        this.harm({ kind: 2, x: this.s.width / 2, y: this.s.dark - 6, dx: -(3 + 9 * speed), dy: 0, wide: this.s.phone ? 44 : 78 });
      }
    }
    if (this.since < Infinity) {
      this.since += dt;
      if (this.since > MENDED && !this.ops.length) this.since = Infinity;
    }
    this.kick *= Math.exp(-dt * 3.4);
    if (Math.abs(this.kick) < 0.4) this.kick = 0;
    return this.since < Infinity || this.flow > 0 || this.kick !== 0 || this.ops.length > 0 || clock < this.busyUntil || this.time.next() < Infinity;
  }
}
