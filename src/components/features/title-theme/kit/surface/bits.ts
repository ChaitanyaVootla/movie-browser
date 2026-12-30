/** What comes loose (pure): crumbs and drops that fall and lie, sparks that go out, low clouds that thin away. */
import { between, type Rng } from "../rng";

export const KINDS = ["crumb", "drop", "spark", "puff"] as const;
export type BitKind = (typeof KINDS)[number];

export interface Throw {
  kind: BitKind;
  n: number;
  x: number;
  y: number;
  /** They start up to this far around x, y, css px. */
  wide?: number;
  /** Radius from, to, css px. */
  size: readonly [number, number];
  /** Css px/s, and where to: angle in radians (-PI / 2 = up) with `spread` to both sides. */
  speed: number;
  angle: number;
  spread: number;
  /** As on the screen, 0..1. */
  color: readonly [number, number, number];
  /** Seconds: how long crumbs lie, how long sparks and puffs live. */
  life?: number;
}

export interface Bit {
  kind: BitKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  turn: number;
  spin: number;
  color: readonly [number, number, number];
  age: number;
  life: number;
  lies: boolean;
  seed: number;
}

export const MOST_BITS = 240;
const FALLS: Record<BitKind, number> = { crumb: 1500, drop: 1400, spark: 520, puff: -9 };
const DRAG: Record<BitKind, number> = { crumb: 0.35, drop: 0.3, spark: 1.6, puff: 2.6 };
const LIFE: Record<BitKind, number> = { crumb: 5, drop: 2, spark: 0.8, puff: 2.6 };
/** They fade over their last part of life, s. */
export const FADE_S = 0.8;
const CATCHES = 0.4;

export class Bits {
  list: Bit[] = [];
  /** Where they come to lie at this x. Only some do (CATCHES): a full row of them looks like beads on a string. */
  floor: (x: number) => number = () => Infinity;
  /** A drop or crumb has come down. */
  landed: ((b: Bit) => void) | null = null;

  constructor(private readonly rng: Rng) {}

  throw(t: Throw): void {
    const { rng } = this;
    for (let i = 0; i < t.n; i++) {
      const small = rng() ** 1.7;
      const angle = t.angle + (rng() + rng() - 1) * t.spread;
      const far = Math.sqrt(rng()) * (t.wide ?? 0);
      const round = rng() * Math.PI * 2;
      // Small ones fly faster.
      const v = t.speed * between(rng, 0.45, 1.1) * (1.25 - 0.5 * small);
      this.list.push({
        kind: t.kind, x: t.x + Math.cos(round) * far, y: t.y + Math.sin(round) * far, vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
        r: t.size[0] + (t.size[1] - t.size[0]) * small, turn: rng() * 6.3, spin: between(rng, -9, 9), color: t.color, age: 0,
        life: (t.life ?? LIFE[t.kind]) * between(rng, 0.7, 1.3), lies: false, seed: rng(),
      });
    }
    if (this.list.length > MOST_BITS) this.list.splice(0, this.list.length - MOST_BITS);
  }

  step(dt: number, height: number): void {
    if (!this.list.length) return;
    for (const b of this.list) {
      b.age += dt;
      if (b.lies) continue;
      const slow = Math.exp(-dt * DRAG[b.kind]);
      b.vx *= slow;
      b.vy = b.vy * slow + FALLS[b.kind] * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.turn += b.spin * dt * (b.kind === "puff" ? 0.03 : 1);
      if (b.kind === "puff" || b.kind === "spark" || b.vy <= 0 || b.seed > CATCHES) continue;
      const floor = this.floor(b.x) - b.r * 0.7;
      if (b.y < floor) continue;
      if (b.y - b.vy * dt > floor + 6) continue; // it began below the floor: let it fall on
      b.y = floor;
      this.landed?.(b);
      if (b.kind === "drop") b.age = b.life;
      else if (b.vy > 130) {
        b.vy *= -between(this.rng, 0.16, 0.34);
        b.vx *= 0.6;
        b.spin = b.vx * 0.12;
      } else {
        b.lies = true;
        b.age = 0;
      }
    }
    this.list = this.list.filter((b) => b.age < b.life && b.y < height + 40);
  }

  /** Seconds until one has to be drawn again: 0 while one flies or fades, Infinity without any. */
  next(): number {
    return this.list.reduce((m, b) => Math.min(m, b.lies ? Math.max(0, b.life - FADE_S - b.age) : 0), Infinity);
  }
  /** Time goes on for those that lie while nothing is drawn. */
  skip(seconds: number): void {
    for (const b of this.list) if (b.lies) b.age += seconds;
  }
}
