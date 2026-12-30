/** The air round the flame and what the flame does in it. Pure: no browser, no drawing. */
import { clamp } from "../kit/geometry";
import { springAtRest, stepSpring, type Spring } from "../kit/physics";

/** The hand as it hovers, on the layer, css px; written by the layer, read here. */
export interface Hover {
  x: number;
  y: number;
  vx: number;
  /** Goes up with every move. */
  moves: number;
  speed: number;
}
export const createHover = (): Hover => ({ x: -1e4, y: -1e4, vx: 0, moves: 0, speed: 0 });

/** Nearer than this a slow hand shields the flame, px at size 1. */
const SHIELD = 150;

export class Flame {
  burning = true;
  lit = 1;
  lean: Spring = { x: 0, v: 0 };
  tall: Spring = { x: 1, v: 0 };
  ember = 0;
  /** 0..1: shielded by a quiet hand, it stands taller and gives more light. */
  care = 0;
  /** 0..1: restless after a draught. */
  stir = 1;
  private wind = 0;
  private held = 0;
  private near = false;
  private seen = 0;

  constructor(readonly x: number, readonly y: number, private readonly size: number) {}

  /** Moving air, 1 = as much as it can stand; `hold`: seconds it goes on. */
  blow(much: number, hold = 0): void {
    if (Math.abs(much) > Math.abs(this.wind) || much * this.wind < 0) this.wind = much;
    this.held = Math.max(this.held, hold);
    this.stir = Math.max(this.stir, Math.min(1, 0.4 + Math.abs(much)));
  }

  /** A hand went by at (x, y), `vx` px/s sideways. The air it moves reaches the flame from anywhere on the hero, weaker from afar. */
  pass(x: number, y: number, vx: number, speed: number): void {
    const far = Math.hypot(x - this.x, y - this.y) / this.size;
    this.near = far < SHIELD && speed < 420;
    if (speed < 420) return;
    const reach = 0.42 + 0.58 * Math.exp(-((far / 260) ** 2));
    this.blow(clamp((Math.sign(vx) * speed) / 1500, -1.25, 1.25) * reach);
  }

  out(): void {
    this.burning = false;
    this.ember = 1;
  }

  light(): void {
    if (this.burning) return;
    this.burning = true;
    this.lit = Math.max(this.lit, 0.15);
    this.tall = { x: 0.16, v: 1.6 };
    this.stir = 1;
  }

  /** True while it moves. */
  step(dt: number, time: number, hover: Hover): boolean {
    if (hover.moves !== this.seen) {
      this.seen = hover.moves;
      this.pass(hover.x, hover.y, hover.vx, hover.speed);
    }
    if (this.held > 0) this.held -= dt;
    else this.wind *= Math.exp(-dt * 4.2);
    this.stir *= Math.exp(-dt * 0.85);
    const want = this.near && this.burning ? 1 : 0;
    this.care += (want - this.care) * (1 - Math.exp(-dt * (want ? 2.2 : 1.1)));
    const wave = this.stir * (1 - 0.8 * this.care);
    const unrest = 0.6 * Math.sin(time * 2.1) + 0.4 * Math.sin(time * 5.3 + 1);
    const lean = this.wind + 0.085 * wave * unrest;
    const hard = Math.min(1, Math.abs(this.wind));
    const tall = this.burning ? 1 + 0.16 * this.care - 0.5 * hard + 0.07 * wave * Math.sin(time * 3.7 + 2) : 0.12;
    stepSpring(this.lean, lean, dt, 2.7, 0.4);
    stepSpring(this.tall, tall, dt, this.burning ? 1.7 : 4, 0.55);
    this.lit += ((this.burning ? 1 : 0) - this.lit) * (1 - Math.exp(-dt * (this.burning ? 5 : 15)));
    if (this.lit < 0.004 && !this.burning) this.lit = 0;
    this.ember = this.burning ? Math.max(0, this.ember - dt * 1.6) : Math.max(0.12, this.ember - dt * 0.3);
    const settled = this.stir < 0.03 && Math.abs(this.care - want) < 0.01 && springAtRest(this.lean, lean, 0.004) && springAtRest(this.tall, tall, 0.004);
    return !settled || (this.burning && (this.lit < 0.99 || this.ember > 0));
  }

  /** How much light it gives, 1 at rest. */
  glow(): number {
    return this.lit * clamp(0.3 + 0.7 * this.tall.x, 0, 1.3) * (1 + 0.45 * this.care);
  }
}
