/** Loose metal (pure): drops that are pulled out, fly, land on the pool, roll and are taken back by it. */
import { clamp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

export const MOST_BEADS = 15;
/** Those that lie before the pool (edge.ts). */
export const STRAY = 5;

export interface Bead {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Full size; `r` grows to it and goes back to 0. */
  size: number;
  /** Where the pool is under it. */
  ground: number;
  /** Seconds it still hangs in the air before it falls. */
  held: number;
  /** Seconds it still lies before the pool takes it; Infinity = it flies. */
  lies: number;
  age: number;
}

const FALLS = 1500;

export class Beads {
  readonly list: Bead[] = [];

  constructor(private readonly rng: Rng, private readonly k: number, private readonly pool: { top: number; bottom: number; edge: (y: number) => number }, private readonly back: (b: Bead) => void) {}

  add(x: number, y: number, r: number, vx: number, vy: number, held = 0): void {
    const { top, bottom } = this.pool;
    const size = r * this.k;
    // Bigger ones come down nearer to us.
    const ground = clamp(Math.max(top + size, y + 6) + between(this.rng, 0.04, 0.5) * (bottom - top), top + size, bottom - size * 0.5);
    if (this.list.length >= MOST_BEADS) this.list.shift();
    this.list.push({ x, y, vx, vy, r: size * 0.4, size, ground, held, lies: Infinity, age: 0 });
  }

  step(dt: number): boolean {
    const { k, rng } = this;
    for (const b of this.list) {
      b.age += dt;
      b.r += (b.size - b.r) * Math.min(1, dt * 16);
      if (b.held > 0) {
        b.held -= dt;
        b.x += b.vx * dt * 0.2;
        continue;
      }
      if (b.lies < Infinity) {
        b.lies -= dt;
        // What came down beside the pool rolls home.
        const out = b.x - this.pool.edge(b.y) + b.size;
        if (out > 0) b.vx -= (260 + out * 5) * k * dt;
        b.vx *= Math.exp(-dt * 1.5);
        b.x += b.vx * dt;
        if (b.lies < 0 && out <= 0) {
          b.size = 0;
          if (b.r < 0.8 * k) b.age = Infinity;
        }
        continue;
      }
      b.vy += FALLS * k * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      const floor = b.ground - b.size * 0.62;
      if (b.y < floor) continue;
      b.y = floor;
      this.back(b);
      if (b.vy > 260 * k && b.size > 3 * k) {
        b.vy *= -between(rng, 0.2, 0.36);
        b.vx *= 0.75;
      } else {
        b.vy = 0;
        b.lies = between(rng, 0.9, 2.6);
      }
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].age === Infinity || this.list[i].x < -40) this.list.splice(i, 1);
    return this.list.length > 0;
  }

  /** x, y, radius and pool of all of them; the first places belong to the stray ones. */
  values(stray: readonly (readonly number[])[]): number[] {
    const all = [...Array.from({ length: STRAY }, (_, i) => stray[i] ?? [0, 0, 0, 0]), ...this.list.map((b) => [b.x, b.y, b.r, b.ground])];
    return Array.from({ length: MOST_BEADS + STRAY }, (_, i) => all[i] ?? [0, 0, 0, 0]).flat();
  }
}
