/** Lava that flies (pure): heavy lumps that are thrown up, cool on their way and fall back into the river. */
import { clamp } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

export const MOST_LUMPS = 26;
const FALLS = 1050;
/** Heat lost a second in the air. */
const COOLS = 0.26;

export interface Lump {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** 0 dark .. 1 white. */
  heat: number;
  /** Where it falls in, css px from the top. */
  ground: number;
}

export class Lumps {
  list: Lump[] = [];

  /** `size`: 1 for a title 550 px wide; `end`: they are gone at this x (the people begin); `falls`: one has come down. */
  constructor(private readonly rng: Rng, private readonly size: number, private readonly end: number, private readonly falls: (l: Lump) => void) {}

  /** `n` lumps from (x, y) upwards, `high` css px at most, to both sides by `wide` (share of the speed). */
  throw(x: number, y: number, n: number, high: number, wide: number, r: readonly [number, number]): void {
    const { rng } = this;
    for (let i = 0; i < n; i++) {
      const v = Math.sqrt(2 * FALLS * high * this.size) * between(rng, 0.55, 1);
      const side = (rng() + rng() - 1) * wide;
      const small = rng() ** 1.7;
      this.list.push({
        x: x + side * 14 * this.size, y, vx: v * side, vy: -v * Math.sqrt(Math.max(0.2, 1 - side * side)), r: (r[1] + (r[0] - r[1]) * small) * this.size,
        heat: between(rng, 0.86, 1.08), ground: y + between(rng, -5, 16) * this.size,
      });
    }
    if (this.list.length > MOST_LUMPS) this.list.splice(0, this.list.length - MOST_LUMPS);
  }

  /** True while one flies. */
  step(dt: number): boolean {
    const down: Lump[] = [];
    for (const l of this.list) {
      l.vy += FALLS * this.size * dt;
      l.x += l.vx * dt;
      l.y += l.vy * dt;
      l.heat = Math.max(0.3, l.heat - COOLS * dt * (1 + 8 / l.r));
      if (l.vy > 0 && l.y >= l.ground) down.push(l);
    }
    if (down.length) {
      this.list = this.list.filter((l) => !down.includes(l));
      down.forEach(this.falls);
    }
    return this.list.length > 0;
  }

  /** x, y, radius, heat of each; the rest 0. */
  values(): number[] {
    return Array.from({ length: MOST_LUMPS }, (_, i) => this.list[i]).flatMap((l) => (l ? [l.x, l.y, l.r * clamp((this.end - l.x) / (60 * this.size), 0, 1), clamp(l.heat, 0, 1.1)] : [0, 0, 0, 0]));
  }

  /** Which way each flies and how much that draws it out (0 .. 0.55). */
  flings(): number[] {
    return Array.from({ length: MOST_LUMPS }, (_, i) => this.list[i]).flatMap((l) => {
      if (!l) return [0, 0];
      const v = Math.hypot(l.vx, l.vy);
      const long = 0.55 * Math.min(1, v / (520 * this.size));
      return v > 1 ? [(l.vx / v) * long, (l.vy / v) * long] : [0, 0];
    });
  }

  /** What they cover with their glow: left, top, right, bottom. */
  box(): [number, number, number, number] {
    if (!this.list.length) return [0, 0, 0, 0];
    const by = (pick: (l: Lump) => number) => this.list.map(pick);
    return [Math.min(...by((l) => l.x - l.r * 4)), Math.min(...by((l) => l.y - l.r * 4)), Math.max(...by((l) => l.x + l.r * 4)), Math.max(...by((l) => l.y + l.r * 4))];
  }
}
