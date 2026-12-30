/** Stolen plans: what the drawing does. The hand turns it and pulls its shells apart, clicks go deeper, the third finds the one line. */
import type { PointerSample } from "../kit";
import { clamp, smoothstep } from "../kit/geometry";
import type { Rng } from "../kit/rng";
import { Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import type { Player } from "../corn-rows/run-own";
import type { PlansScene } from "./layout";
import { LAYER_COUNT, LAYERS } from "./lines";

/** So long after the last touch it closes again, s. */
const PATIENCE = 6;
const REST_TURN = 0.1;

export class Plans implements Player {
  /** Turn, visible, wide, tall for every layer; and how far it is lifted. */
  readonly layers = new Float32Array(LAYER_COUNT * 4);
  readonly lift = new Float32Array(LAYER_COUNT);
  readonly hand = { x: 0, y: 0, on: 0 };
  readonly ping = { x: 0, y: 0, r: 0, on: 0 };
  turn = REST_TURN;
  tilt = 0.21;
  zoom = 1;
  open = 0;
  deep = 0;
  roll = 0.5;
  built = 1;
  scan = 0;
  scanOn = 0;
  way = 0;
  power = 1;
  hot = 0;
  flare = 0;
  fly = 0;
  private spin = 0;
  private lag = REST_TURN;
  private lean = 0;
  private wantLean = 0;
  private wantOpen = 0;
  private wantDeep = 0;
  private wantHand = 0;
  private touched = -99;
  private clock = 0;
  private busy = false;
  private readonly time = new Timeline();

  constructor(private readonly s: PlansScene, private readonly rng: Rng) {
    this.write();
  }

  stroke({ from, to, speed }: StrokeStep): void {
    this.touched = this.clock;
    const [dx, dy] = [(to.x - from.x) / this.s.r, (to.y - from.y) / this.s.r];
    this.turn += dx * 0.75;
    this.spin = clamp(this.spin * 0.7 + Math.sign(dx) * Math.min(3.4, speed / 420) * 0.3 * Math.min(1, Math.abs(dx) * 14), -3.4, 3.4);
    this.wantOpen = clamp(this.wantOpen + Math.abs(dy) * 0.8 + Math.hypot(dx, dy) * 0.16, 0, 1);
    Object.assign(this.hand, { x: to.x, y: to.y });
    this.wantHand = 1;
  }
  hover(p: PointerSample): boolean {
    const near = clamp(1.6 - Math.hypot(p.x - this.s.cx, p.y - this.s.cy) / (this.s.r * 1.5), 0, 1);
    this.wantHand = near;
    this.wantLean = clamp((p.x - this.s.cx) / this.s.width, -0.5, 0.5) * 0.5;
    Object.assign(this.hand, { x: p.x, y: p.y });
    return near > 0 || Math.abs(this.wantLean - this.lean) > 0.02;
  }
  click(go: Go, x: number, y: number): void {
    this.touched = this.clock;
    Object.assign(this.ping, { x, y, r: 0, on: 1 });
    const far = this.s.r * 2.6;
    this.time.over(0.95, (k) => Object.assign(this.ping, { r: far * k ** 0.8, on: (1 - k) * Math.min(1, k * 12) }));
    if (this.busy) return;
    this.spin += x < this.s.cx ? -0.5 : 0.5;
    if (go === 1) this.wantDeep = 1;
    else if (go === 2) this.wantDeep = 2;
    else this.finale();
  }
  /** One line of light finds its way in; the core answers, all of it burns out and is drawn anew. */
  private finale(): void {
    const { time } = this;
    this.busy = true;
    this.wantDeep = this.wantOpen = 0;
    this.spin = 0;
    const [turn, whole] = [this.turn, Math.PI * 2];
    const home = REST_TURN + Math.round((turn - REST_TURN) / whole) * whole;
    time.over(0.9, (k) => {
      const e = smoothstep(0, 1, k);
      this.turn = turn + (home - turn) * e;
      this.power = 1 - 0.72 * e;
    });
    time.over(1.9, (k) => (this.way = k * (0.6 + 0.4 * k)), 0.6);
    time.over(1.1, (k) => {
      const e = k * k;
      this.power = 0.28 + 1.9 * e;
      this.hot = 0.95 * e;
      this.flare = 1.15 * e;
    }, 2.45);
    time.over(1.0, (k) => {
      this.fly = 0.55 * k * k;
      this.power = 2.18 * (1 - k) ** 1.6;
      this.flare = 1.15 * (1 - k) ** 1.7;
    }, 3.6);
    time.after(4.65, () => {
      this.way = this.fly = this.hot = this.flare = this.built = 0;
      this.power = 1;
    });
    time.over(4.4, (k) => (this.built = k < 1 ? k * (0.6 + 0.4 * k) : 1), 4.9);
    time.after(9.3, () => {
      this.busy = false;
      this.touched = this.clock;
    });
  }
  /** Turns a little while a bright cut goes through it; every third time it opens and closes by itself. */
  alone(turn: number): void {
    if (this.busy) return;
    const was = this.turn;
    const by = turn % 2 ? 0.5 : -0.5;
    this.time.over(5.2, (k) => {
      if (this.busy || this.clock - this.touched < 5) return;
      this.turn = was + by * Math.sin(Math.PI * smoothstep(0, 1, k)) * 0.9;
    });
    this.time.over(3, (k) => {
      this.scan = -1.05 + 2.1 * k;
      this.scanOn = Math.sin(Math.PI * k);
    }, 0.1);
    if (turn % 3 === 2) this.time.over(3.6, (k) => (this.wantOpen = this.busy ? 0 : 0.5 * Math.sin(Math.PI * k)), 0.6);
    this.roll += this.rng() * 0.01;
  }

  step(dt: number, clock: number): boolean {
    this.clock = clock;
    this.time.step(clock);
    if (dt <= 0) return true;
    const idle = clock - this.touched;
    if (!this.busy) {
      this.turn += this.spin * dt;
      this.spin *= Math.exp(-dt * 1.5);
      if (idle > 1.4 && this.time.next() > 0) this.wantOpen *= Math.exp(-dt * 1.6);
      if (idle > PATIENCE) this.wantDeep = 0;
      // The cut-open side comes back to us.
      if (idle > PATIENCE * 0.6 && this.time.next() > 0) {
        const home = REST_TURN + Math.round((this.turn - REST_TURN) / (Math.PI * 2)) * Math.PI * 2;
        this.turn += (home - this.turn) * (1 - Math.exp(-dt * 0.9));
      }
    }
    if (idle > 0.3) this.wantHand *= Math.exp(-dt * 1.2);
    const go = (from: number, to: number, pace: number) => from + (to - from) * (1 - Math.exp(-dt * pace));
    const was = [this.turn, this.lag, this.open, this.deep, this.lean, this.hand.on];
    this.lag = go(this.lag, this.turn, 3.2);
    this.open = go(this.open, this.wantOpen, 5);
    this.deep = go(this.deep, this.wantDeep, 3);
    this.lean = go(this.lean, this.wantLean, 3);
    this.hand.on = go(this.hand.on, this.wantHand, 6);
    this.roll += dt * (0.25 + Math.abs(this.spin));
    this.write();
    const now = [this.turn, this.lag, this.open, this.deep, this.lean, this.hand.on];
    const moved = now.some((v, i) => Math.abs(v - was[i]) > 0.0004) || Math.abs(this.spin) > 0.01;
    return moved || this.busy || this.time.next() === 0 || this.wantDeep > 0 || this.wantOpen > 0.01;
  }

  private write(): void {
    const { open, deep } = this;
    const one = clamp(deep, 0, 1);
    const two = clamp(deep - 1, 0, 1);
    this.zoom = 1 + 0.32 * one + 1.05 * two;
    const outer = this.turn + this.lean;
    const inner = this.lag + this.lean;
    const set = (l: number, turn: number, seen: number, wide: number, tall: number, lift = 0) => {
      this.layers.set([turn, seen, wide, tall], l * 4);
      this.lift[l] = lift;
    };
    const part = open * 0.42 + one * 0.55;
    set(LAYERS.hullUp, outer, 1 - 0.93 * one, 1 + open * 0.1 + one * 0.25, 1 + one * 0.12, part);
    set(LAYERS.hullLow, outer, 1 - 0.93 * one, 1 + open * 0.1 + one * 0.25, 1 + one * 0.12, -part);
    set(LAYERS.frame, outer * 0.6 + inner * 0.4, 1 - 0.8 * one, 1 + open * 0.05, 1 + open * 0.3 + one * 0.2);
    set(LAYERS.decks, inner, (1 + 0.5 * one) * (1 - 0.9 * two), 1 + two * 0.5, 1 + open * 0.42 + one * 0.5 + two * 0.6);
    set(LAYERS.shafts, inner, 1 + 0.5 * one, 1, 1 + open * 0.3 + one * 0.3);
    set(LAYERS.core, -inner * 1.5 + this.roll * 0.2, 1 + 0.4 * two, 1 + open * 0.15 + two * 0.1, 1 + open * 0.15 + two * 0.1);
    set(LAYERS.girdle, outer, 1 - 0.75 * one, 1 + open * 0.16 + one * 0.3, 1);
    set(LAYERS.dials, -outer * 0.35, 1 - 0.4 * two, 1 + open * 0.06, 1);
    set(LAYERS.side, 0, this.s.side[2] > 0 ? 0.7 - 0.3 * two : 0, 1, 1);
    set(LAYERS.way, outer, 1, 1, 1);
    set(LAYERS.dust, 0, 1, 1, 1);
  }
}
