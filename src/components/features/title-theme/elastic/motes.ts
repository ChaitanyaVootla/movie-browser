/** What flies: seeds and heavy drops from the trees, and the red dust. Pure. Units and axes as in `body.ts`. */
import { between, type Rng } from "../kit";

export const PULL = 1500;
export const SEED = 0;
export const DROP = 1;
export const SPLASH = 2;

export interface Seed {
  kind: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  turn: number;
  spin: number;
  /** The ground it will reach: a little nearer to us than the letters. */
  floor: number;
  /** The letter it is meant for; -1 once it has hit. */
  aim: number;
  still: number;
  gone: boolean;
}
/** One step of the flight; true when it touches the ground hard enough to raise dust. */
export function fly(s: Seed, h: number): boolean {
  s.vy += PULL * h;
  s.x += s.vx * h;
  s.y += s.vy * h;
  s.turn += s.spin * h;
  if (s.y < s.floor) return false;
  s.y = s.floor;
  if (s.kind !== SEED) {
    s.gone = true;
    return s.kind === DROP;
  }
  const hard = s.vy > 130;
  s.vy = hard ? -s.vy * 0.42 : 0;
  s.vx *= hard ? 0.62 : Math.exp(-h * 5);
  s.spin = s.vx / s.r;
  if (!hard) s.still += h;
  // It lies there for a breath, then the dust has it.
  if (s.still > 1.5) s.gone = true;
  return hard;
}
/** How much of a seed is still to be seen. */
export const seen = (s: Seed): number => Math.min(1, (1.5 - s.still) / 0.5);

export interface Dust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  a: number;
}
export const MOST_DUST = 90;
export class DustCloud {
  readonly all: Dust[] = [];
  constructor(private readonly rng: Rng) {}
  /** Dust jumps off the ground between two places. `force` 0 to 1. */
  puff(from: number, to: number, y: number, force: number, drift = 0): void {
    const count = Math.round((2 + (to - from) / 7) * (0.6 + force));
    for (let i = 0; i < count && this.all.length < MOST_DUST; i++) {
      const side = this.rng() * 2 - 1;
      this.all.push({
        x: from + (to - from) * this.rng(),
        y: y + between(this.rng, -1, 3),
        vx: side * between(this.rng, 8, 46) * (0.5 + force) + drift,
        vy: -between(this.rng, 10, 58) * (0.4 + force),
        r: between(this.rng, 1.6, 4.6) * (0.8 + force * 0.6),
        age: 0,
        life: between(this.rng, 0.45, 1.15) * (0.7 + force * 0.5),
        a: between(this.rng, 0.2, 0.5) * (0.5 + force * 0.6),
      });
    }
  }
  step(dt: number): void {
    for (const d of this.all) {
      const slow = Math.exp(-dt * 3.4);
      d.vx *= slow;
      d.vy = d.vy * slow + 16 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.r += dt * 7;
      d.age += dt;
    }
    for (let i = this.all.length - 1; i >= 0; i--) if (this.all[i].age > this.all[i].life) this.all.splice(i, 1);
  }
}
