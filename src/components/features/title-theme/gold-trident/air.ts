/** Bubbles (pure): those that sit on the metal and grow, and those that have let go and rise. */
import { between, type Rng } from "../kit";

export interface Bubble {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  r: number;
  age: number;
  life: number;
  sway: number;
}

export interface Burst {
  n: number;
  x: number;
  y: number;
  z: number;
  wide: number;
  /** Css px/s and where to, radians, with a spread to both sides. */
  speed: number;
  angle: number;
  spread: number;
  size: readonly [number, number];
}

export const MOST_AIR = 260;

export class Air {
  list: Bubble[] = [];
  constructor(private readonly rng: Rng) {}

  burst(b: Burst): void {
    const { rng } = this;
    for (let i = 0; i < b.n; i++) {
      const a = b.angle + (rng() + rng() - 1) * b.spread;
      const v = b.speed * between(rng, 0.15, 1.1);
      const far = Math.sqrt(rng()) * b.wide;
      const round = rng() * Math.PI * 2;
      this.list.push({
        x: b.x + Math.cos(round) * far, y: b.y + Math.sin(round) * far, z: b.z + between(rng, -40, 40), vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        r: b.size[0] + (b.size[1] - b.size[0]) * rng() ** 3.2, age: -rng() * 0.12, life: between(rng, 1.6, 3.4), sway: rng() * 6.28,
      });
    }
    if (this.list.length > MOST_AIR) this.list.splice(0, this.list.length - MOST_AIR);
  }

  /** `pull`: what the sea does to it there, px/s. True while one is in the water. */
  step(dt: number, pull?: (b: Bubble) => readonly [number, number]): boolean {
    for (const b of this.list) {
      b.age += dt;
      if (b.age < 0) continue;
      // Big ones rise faster and stagger.
      const rise = 34 + 26 * Math.sqrt(b.r);
      const slow = Math.exp(-dt * 3.4);
      const [px, py] = pull?.(b) ?? [0, 0];
      b.vx = px + (b.vx - px) * slow;
      b.vy = py - rise + (b.vy - py + rise) * slow;
      b.x += (b.vx + Math.sin(b.age * 7 + b.sway) * 9 * Math.min(1, b.r / 3)) * dt;
      b.y += b.vy * dt;
    }
    this.list = this.list.filter((b) => b.age < b.life && b.y > -20);
    return this.list.length > 0;
  }
}

/** Bubbles on the metal: each has a size it grows to, and waits a while after it was shaken off. */
export class Pearls {
  readonly size: Float32Array;
  readonly full: Float32Array;
  constructor(readonly n: number, private readonly rng: Rng) {
    this.full = Float32Array.from({ length: n }, () => 0.55 + 2.1 * rng() ** 3);
    this.size = Float32Array.from(this.full);
  }
  /** Lets some of them go: `each` gets the index and the radius it had. */
  shake(share: number, each: (i: number, r: number) => void): void {
    for (let i = 0; i < this.n; i++) {
      if (this.size[i] < 0.4 || this.rng() > share) continue;
      each(i, this.size[i]);
      this.size[i] = -between(this.rng, 0.4, 2);
    }
  }
  /** They come back slowly; true while one grows where it can be seen. */
  step(dt: number): boolean {
    let grows = false;
    for (let i = 0; i < this.n; i++) {
      if (this.size[i] >= this.full[i]) continue;
      this.size[i] = Math.min(this.full[i], this.size[i] + dt * (this.size[i] < 0 ? 1 : 0.75));
      grows = true;
    }
    return grows;
  }
}
