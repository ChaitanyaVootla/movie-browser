/** Photon fire: what her light does. It flows, goes with the hand, is thrown, and once gathers into a star behind the title. */
import type { PointerSample } from "../kit";
import { clamp, smoothstep, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import { Timeline, type Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import type { Player } from "../corn-rows/run-own";
import type { PhotonScene } from "./layout";

export const TRAIL = 16;
export const BURSTS = 3;
/** So long the tail behind the hand glows, s, and so long it is at most, css px. */
const GLOWS = 0.85;
const LONGEST = 620;
const BURST_LASTS = 2.4;

/** `n` points at even distances along a line, from its head; how long the line is. */
export function evenly(line: readonly Point[], n: number, most: number, out: Float32Array): number {
  if (!line.length) return 0;
  let whole = 0;
  for (let i = 1; i < line.length; i++) whole += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y);
  const long = Math.min(most, whole);
  let [i, done] = [0, 0];
  for (let k = 0; k < n; k++) {
    const want = (long * k) / (n - 1);
    let piece = i + 1 < line.length ? Math.hypot(line[i + 1].x - line[i].x, line[i + 1].y - line[i].y) : 0;
    while (i + 2 < line.length && done + piece < want) {
      done += piece;
      i++;
      piece = Math.hypot(line[i + 1].x - line[i].x, line[i + 1].y - line[i].y);
    }
    const next = line[Math.min(i + 1, line.length - 1)];
    const f = piece > 0 ? clamp((want - done) / piece, 0, 1) : 0;
    out[k * 2] = line[i].x + (next.x - line[i].x) * f;
    out[k * 2 + 1] = line[i].y + (next.y - line[i].y) * f;
  }
  // The hand trembles, light does not.
  for (let pass = 0; pass < 2; pass++) {
    for (let k = 1; k < n - 1; k++) for (const c of [0, 1]) out[k * 2 + c] = (out[k * 2 - 2 + c] + 2 * out[k * 2 + c] + out[k * 2 + 2 + c]) / 4;
  }
  return long;
}

export class Photon implements Player {
  /** How far it has flowed; everything that streams reads it. */
  flow = 6.4;
  readonly trail = new Float32Array(TRAIL * 2);
  trailOn = 0;
  readonly pull = { x: 0, y: 0, on: 0 };
  /** x, y, age (s, below 0 = none), seed of each. */
  readonly bursts = new Float32Array(BURSTS * 4).map((_, i) => (i % 4 === 2 ? -1 : 0));
  gather = 0;
  ring = 0;
  grown = 1;
  star = 0;
  flare = 0;
  private pace = 0;
  private wantPace = 0;
  private wantPull = 0;
  private points: (Point & { at: number })[] = [];
  private clock = 0;
  private touched = -99;
  private next = 0;
  private busy = false;
  private readonly time = new Timeline();

  constructor(private readonly s: PhotonScene, private readonly rng: Rng) {}

  stroke({ to }: StrokeStep): void {
    this.touched = this.clock;
    this.points.unshift({ ...to, at: this.clock });
    if (this.points.length > 90) this.points.length = 90;
    Object.assign(this.pull, { x: to.x, y: to.y });
    [this.wantPull, this.wantPace] = [1, 1.5];
  }
  hover(p: PointerSample): boolean {
    if (p.y > this.s.height || p.y < 0) return false;
    Object.assign(this.pull, { x: p.x, y: p.y });
    this.wantPull = 0.62;
    this.wantPace = Math.max(this.wantPace, 0.35);
    this.touched = this.clock;
    return true;
  }
  click(go: Go, x: number, y: number): void {
    this.touched = this.clock;
    this.throwTo(x, y);
    this.wantPace = 1.4;
    if (this.busy) return;
    if (go === 2) for (const side of [-1, 1]) this.time.after(0.16, () => this.throwTo(x + side * this.s.star.r * between(this.rng, 0.42, 0.6), y - between(this.rng, 20, 60)));
    if (go === 3) this.fullPower();
  }
  private throwTo(x: number, y: number): void {
    this.bursts.set([x, y, 0, this.rng()], this.next * 4);
    this.next = (this.next + 1) % BURSTS;
  }
  /** Slowly up, a long breath, slowly out: one bright change in five seconds. */
  private fullPower(): void {
    const { time } = this;
    this.busy = true;
    time.over(1.9, (k) => {
      this.gather = k;
      this.star = smoothstep(0.35, 1, k) ** 1.5;
      this.flare = 0.8 * this.star;
      this.wantPace = 2.4;
    }, 0.35);
    time.over(2.3, (k) => {
      this.ring = 1 - (1 - k) ** 1.25;
      this.star = (1 - k) ** 2;
      this.flare = 0.8 * (1 - k) ** 1.5;
    }, 3);
    time.after(5.35, () => {
      this.gather = this.ring = this.star = this.flare = this.grown = 0;
    });
    time.over(2.6, (k) => {
      this.grown = 1 - (1 - k) ** 1.6;
      this.wantPace = 1.6;
    }, 5.4);
    time.after(8.05, () => (this.busy = false));
  }
  alone(turn: number): void {
    this.time.over(4.6, (k) => (this.wantPace = Math.max(this.wantPace, 1.15 * Math.sin(Math.PI * Math.min(1, k * 1.05)))));
    if (turn % 3 === 0) this.time.after(1.2, () => this.throwTo(this.s.star.x + between(this.rng, -0.8, 0.8) * this.s.star.r, this.s.ink.top * between(this.rng, 0.3, 0.7)));
  }

  step(dt: number, clock: number): boolean {
    this.clock = clock;
    this.time.step(clock);
    if (dt <= 0) return true;
    const go = (from: number, to: number, pace: number) => from + (to - from) * (1 - Math.exp(-dt * pace));
    if (clock - this.touched > 0.35) this.wantPull = 0;
    this.pull.on = go(this.pull.on, this.busy ? 0 : this.wantPull, this.wantPull > this.pull.on ? 7 : 2.2);
    this.pace = go(this.pace, this.wantPace, 3);
    this.wantPace *= Math.exp(-dt * 1.7);
    this.flow += this.pace * dt;
    // The tail drifts with the stream and burns down from its far end.
    for (const p of this.points) {
      p.x -= 26 * dt;
      p.y -= 9 * dt;
    }
    this.points = this.points.filter((p) => clock - p.at < GLOWS);
    const long = this.points.length > 1 ? evenly(this.points, TRAIL, LONGEST, this.trail) : 0;
    this.trailOn = go(this.trailOn, clamp(long / 70, 0, 1), long > 0 ? 14 : 4);
    let burning = false;
    for (let i = 0; i < BURSTS; i++) {
      const age = this.bursts[i * 4 + 2];
      if (age < 0) continue;
      this.bursts[i * 4 + 2] = age + dt > BURST_LASTS ? -1 : age + dt;
      burning = true;
    }
    return burning || this.busy || this.points.length > 0 || this.trailOn > 0.01 || this.pace > 0.012 || this.pull.on > 0.01 || this.time.next() === 0;
  }
}
