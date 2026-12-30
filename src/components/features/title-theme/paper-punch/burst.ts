import { clamp } from "../kit/geometry";

/** Holes that can be open at the same time. */
export const BURSTS = 4;

/** How the paper behaves: it bulges, gives way, its flaps swing over and stay; later they are pressed back. All pure. */
const BULGE_S = 0.09;
const OPEN = 0.64;
const SPRING = 15;
const DAMP = 0.3;

/** One hole somebody punched from behind. */
export class Burst {
  private age = 0;
  private lift = -1;
  private speed = 0;
  private closing = -1;
  private from = 0;

  constructor(readonly x: number, readonly y: number, readonly r: number, readonly seed: number, private readonly hold: number) {}

  /** Presses the flaps back, now. */
  shut(seconds = 0.3): void {
    if (this.closing < 0) [this.closing, this.from] = [seconds, Math.max(this.lift, -1)];
  }
  /** A gust through the hole. */
  push(by: number): void {
    if (this.lift > 0) this.speed += by;
  }
  /** False when there is nothing left of it. */
  step(dt: number): boolean {
    this.age += dt;
    if (this.closing < 0 && this.age > this.hold) this.shut(0.9);
    if (this.closing >= 0) {
      const left = this.closing - dt;
      const k = clamp(dt / Math.max(this.closing, dt), 0, 1);
      this.lift += (-1 - this.lift) * k;
      this.closing = Math.max(left, 0);
      return left > 0;
    }
    if (this.age < BULGE_S) return true;
    for (let t = dt; t > 0; t -= 1 / 240) {
      const s = Math.min(t, 1 / 240);
      this.speed += (SPRING * SPRING * (OPEN - this.lift) - 2 * DAMP * SPRING * this.speed) * s;
      this.lift += this.speed * s;
    }
    return true;
  }
  /** Is anything of it still moving? */
  get moves(): boolean {
    return this.closing >= 0 || this.age < 1.6 || Math.abs(this.speed) > 0.02;
  }
  /** How far the flaps are over: -1 closed .. 0 upright .. 1 flat on the page. */
  get flap(): number {
    return clamp(this.lift, -1, 0.95);
  }
  /** How high the paper stands around it, css px. */
  get bulge(): number {
    const rise = Math.min(1, this.age / BULGE_S);
    return this.r * (this.age < BULGE_S ? 0.5 * rise : 0.16 + 0.34 * Math.exp(-(this.age - BULGE_S) * 9)) * clamp((this.lift + 1) * 4 + (this.age < BULGE_S ? 1 : 0), 0, 1);
  }
  get glow(): number {
    return 0.62 + 0.5 * Math.exp(-Math.max(0, this.age - BULGE_S) * 2.2);
  }
  /** 0 = whole paper again. */
  get there(): number {
    return this.age < BULGE_S ? 0 : clamp((this.lift + 1) * 6, 0, 1);
  }
}
