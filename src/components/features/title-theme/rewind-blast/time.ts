/** Rewind blast: the time of the blast. Everything that flies is a function of it, so it folds back exactly. Pure. */
import type { PointerSample } from "../kit";
import { clamp } from "../kit/geometry";
import type { Rng } from "../kit/rng";
import type { Go } from "../kit/surface/events";
import type { StrokeStep } from "../kit/surface/hand";
import type { Player } from "../corn-rows/run-own";
import type { BlastScene } from "./layout";

/** Blast time: 0 in the ground, REST standing in the air, LANDED all fallen. */
export const REST = 1;
export const LANDED = 3.5;
/** The furthest the hand takes it. */
const FAR = 2.3;
/**
 * The fastest it follows the hand, blast time a second. Any calm drag is slower; without it, shaking the hand on a phone let
 * the dark cloud cover and clear the bright sky four times a second (a flash).
 */
export const FASTEST = 3;

export interface Shot {
  x: number;
  y: number;
  reach: number;
  /** Which throw it is: another number, other ways. */
  throw: number;
  tau: number;
  /** Seconds since it turned to rain; 0 = it has not. */
  rain: number;
  /** 0..1: how much of it comes at us. */
  near: number;
}

interface Part {
  long: number;
  start?: () => void;
  run?: (k: number) => void;
}

const rise = (k: number) => 1 - Math.pow(1 - k, 2.4);
const fold = (k: number) => 1 - rise(1 - k);
const fall = (k: number) => Math.pow(k, 1.45);
/** Full speed until it is stopped. */
const slam = (k: number) => 1 - Math.pow(1 - k, 1.25);

export class BlastTime implements Player {
  readonly shots: [Shot, Shot];
  /** How fast time runs now, blast time a second; its sign is the way. */
  rate = 0;
  /** 0..1: the sky clears for a moment. */
  clear = 0;
  private parts: Part[] = [];
  private spent = 0;
  private began = false;
  private throws: number;
  /** Seconds the hand has been away; -1: it is not in the hand. */
  private away = -1;
  private fling = 0;
  /** Where the hand has turned it to; the blast follows. */
  private hand = REST;
  /** Where the passing pointer leaves it. */
  private hang = REST;

  constructor(private readonly s: BlastScene, rng: Rng) {
    this.throws = 1 + Math.floor(rng() * 5000);
    const at = { x: s.foot.x, y: s.foot.y, reach: s.reach, rain: 0, near: 0 };
    this.shots = [{ ...at, throw: this.throws, tau: REST }, { ...at, throw: 0, tau: 0 }];
  }

  private next = () => ++this.throws;

  private move(shot: Shot, to: number, long: number, ease: (k: number) => number): Part {
    let from = 0;
    return { long, start: () => { from = shot.tau; }, run: (k) => { shot.tau = from + (to - from) * ease(k); } };
  }
  private both(a: Part, b: Part): Part {
    return { long: a.long, start: () => { a.start?.(); b.start?.(); }, run: (k) => { a.run?.(k); b.run?.(k); } };
  }
  private wait = (long: number, start?: () => void): Part => ({ long, start });

  private home = () => {
    const { foot, reach } = this.s;
    Object.assign(this.shots[0], { x: foot.x, y: foot.y, reach, near: 0, rain: 0, tau: 0, throw: this.next() });
    this.shots[1].tau = 0;
  };

  /** Starts anew from what is in the air now. */
  private play(...parts: Part[]): void {
    this.parts = parts;
    [this.spent, this.began, this.away, this.fling, this.hang] = [0, false, -1, 0, REST];
  }

  alone(_turn: number): void {
    const a = this.shots[0];
    this.play(this.move(a, 0, 1.15, fold), this.wait(0.28, this.home), this.move(a, REST, 1.5, rise));
  }

  click(go: Go, x: number): void {
    const [a, b] = this.shots;
    const at = clamp(x, this.s.room[0], this.s.room[1]);
    this.clear = 0;
    if (a.rain > 0) this.home();
    if (go === 1) {
      // Let go: all of it falls. Then where the hand was.
      this.play(
        this.both(this.move(a, LANDED, 1.25, fall), this.move(b, 0, 1.25, fold)),
        this.wait(0.12, () => { this.home(); a.x = at; }),
        this.move(a, REST, 1.15, rise), this.wait(1.5), this.move(a, 0, 1, fold), this.wait(0.22, this.home), this.move(a, REST, 1.5, rise),
      );
    } else if (go === 2) {
      // One goes up while the other goes back.
      Object.assign(b, { x: at, reach: this.s.reach * 0.86, throw: this.next(), tau: 0, near: 0 });
      this.play(
        this.both(this.move(b, REST, 1.2, rise), this.move(a, 0, 1.2, fold)), this.wait(0.5, () => { a.throw = this.next(); }),
        this.both(this.move(a, REST, 1.2, rise), this.move(b, 0, 1.2, fold)), this.wait(0.35, () => { b.throw = this.next(); }),
        this.both(this.move(b, REST, 1.1, rise), this.move(a, 0, 1.1, fold)), this.wait(0.5, () => { a.throw = this.next(); }),
        this.both(this.move(a, REST, 1.5, rise), this.move(b, 0, 1.3, fold)),
      );
    } else {
      // The same second three times, each time a little further.
      const { reach } = this.s;
      this.play(
        this.both(this.move(a, 0, 0.6, fold), this.move(b, 0, 0.6, fold)), this.wait(0.15, this.home),
        this.move(a, 0.42, 0.62, slam), this.move(a, 0, 0.45, fold), this.wait(0.12, () => { a.reach = reach * 1.15; a.near = 0.4; }),
        this.move(a, 0.72, 0.7, slam), this.move(a, 0, 0.5, fold), this.wait(0.12, () => { a.reach = reach * 1.34; a.near = 1; }),
        this.move(a, 1.12, 0.85, slam), this.wait(0.9),
        { long: 2.4, run: (k) => { a.rain = Math.max(0.001, k * 2.4); this.clear = Math.sin(Math.PI * Math.min(1, k * 1.02)); } },
        this.wait(0.35, this.home), this.move(a, REST, 1.6, rise),
      );
    }
  }

  stroke(step: StrokeStep): void {
    const a = this.shots[0];
    if (a.rain > 0) this.home();
    const by = ((step.to.x - step.from.x) / (this.s.width * (this.s.phone ? 0.75 : 0.42))) * REST;
    if (this.away < 0) {
      this.play();
      this.hand = a.tau;
    }
    this.shots[1].tau = 0;
    a.near = 0;
    this.hand = clamp(this.hand + by, 0, FAR);
    this.fling = Math.abs(step.speed) > 700 ? Math.sign(by) * Math.min(2.6, (Math.abs(by) * 30)) : 0;
    this.away = 0;
  }

  /** The hand that only passes turns it a little. */
  hover(p: PointerSample): boolean {
    if (this.parts.length || this.away >= 0) return false;
    this.hang = REST + clamp((p.x - this.shots[0].x) / this.s.width, -0.5, 0.5) * 0.34;
    return Math.abs(this.hang - this.shots[0].tau) > 0.004;
  }

  step(dt: number, _clock: number): boolean {
    const a = this.shots[0];
    const was = a.tau;
    let busy = false;
    let left = dt;
    while (this.parts.length && left > 0) {
      busy = true;
      const part = this.parts[0];
      if (!this.began) {
        part.start?.();
        this.began = true;
      }
      const take = Math.min(left, part.long - this.spent);
      this.spent += take;
      left -= take;
      part.run?.(Math.min(1, this.spent / part.long));
      if (this.spent >= part.long - 1e-6) {
        this.parts.shift();
        [this.spent, this.began] = [0, false];
      }
    }
    if (busy) {
      if (!this.parts.length) {
        this.clear = 0;
        this.hang = REST;
      }
    } else if (this.away >= 0) {
      busy = true;
      this.away += dt;
      this.hand = clamp(this.hand + this.fling * dt, 0, FAR);
      const to = this.hand - a.tau;
      // Out of the ground it comes another way than it went in.
      if (a.tau <= 0.001 && to > 0.001) a.throw = this.next();
      a.tau += clamp(to, -FASTEST * dt, FASTEST * dt);
      this.fling *= Math.exp(-dt * 3.2);
      if (this.away > 1.5) this.play(...(a.tau < 0.02 ? [this.wait(0.05, this.home)] : []), this.move(a, REST, 1.5, (k) => k * k * (3 - 2 * k)));
    } else {
      const to = this.hang - a.tau;
      if (Math.abs(to) > 0.002) {
        a.tau += to * (1 - Math.exp(-dt * 5));
        busy = true;
      } else if (this.rate !== 0) busy = true;
    }
    if (dt > 0) this.rate += ((a.tau - was) / dt - this.rate) * (1 - Math.exp(-dt * 22));
    if (!busy || Math.abs(this.rate) < 0.004) this.rate = 0;
    return busy;
  }
}
