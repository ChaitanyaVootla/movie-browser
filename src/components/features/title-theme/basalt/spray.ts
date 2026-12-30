/** Pure: what comes out of the cracks when a column goes down: sea water torn to drops, its mist, and grit. */
import { between, type Rng } from "../kit";
import type { Cell } from "./cells";

export const MOST_BITS = 260;
export const MIST = 0;
export const DROP = 1;
export const GRIT = 2;

export interface Bit {
  kind: number;
  x: number;
  h: number;
  z: number;
  vx: number;
  vh: number;
  vz: number;
  /** Half its size. */
  r: number;
  life: number;
  lasts: number;
  seed: number;
  much: number;
}

export class Spray {
  readonly bits: Bit[] = [];
  /** What may still come out in this moment: it fills up slowly, so quick clicks cannot make the air flicker. */
  private store = 1;
  constructor(private readonly rng: Rng) {}

  step(dt: number): void {
    this.store = Math.min(1, this.store + dt * 0.55);
    let kept = 0;
    for (const b of this.bits) {
      b.life += dt;
      if (b.life > b.lasts) continue;
      if (b.kind === MIST) {
        const slow = Math.exp(-dt * 2.6);
        [b.vx, b.vh, b.vz] = [b.vx * slow - 9 * dt, b.vh * slow + 3 * dt, b.vz * slow];
        b.r += (26 / (1 + b.life * 3)) * dt;
      } else {
        const slow = Math.exp(-dt * (b.kind === DROP ? 0.9 : 0.3));
        [b.vx, b.vh, b.vz] = [b.vx * slow, b.vh * slow - 620 * dt, b.vz * slow];
      }
      [b.x, b.h, b.z] = [b.x + b.vx * dt, b.h + b.vh * dt, b.z + b.vz * dt];
      this.bits[kept++] = b;
    }
    this.bits.length = kept;
  }

  private add(b: Bit): void {
    if (this.bits.length < MOST_BITS) this.bits.push(b);
  }

  /** Out of the cracks round a column whose neighbours stand at `h`; `force` 0..1. */
  burst(c: Cell, h: number, force: number): void {
    const { rng } = this;
    const much = force * (0.25 + 0.75 * this.store);
    this.store = Math.max(0, this.store - force * 0.34);
    const n = c.corners.length;
    if (!n) return;
    // Not all round alike: it breaks out where the crack is widest.
    const strong = rng() * n;
    const spot = (): [number, number, number] => {
      const k = Math.floor(rng() < 0.55 ? (strong + between(rng, -0.8, 0.8) + n) % n : rng() * n) % n;
      const [a, b, t] = [c.corners[k], c.corners[(k + 1) % n], rng()];
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(a[1] + b[1] - 2 * c.z, a[0] + b[0] - 2 * c.x)];
    };
    for (let i = 0; i < 8 + 46 * much; i++) {
      const [x, z, turn] = spot();
      const up = between(rng, 80, 430) * (0.45 + 0.55 * much) * (0.55 + 0.45 * rng());
      this.add({ kind: DROP, x, h: h - 3, z, vx: Math.cos(turn) * between(rng, -8, 66), vh: up, vz: Math.sin(turn) * between(rng, -8, 50), r: between(rng, 0.45, 1.25), life: -rng() * 0.09, lasts: between(rng, 0.35, 1.05), seed: rng(), much: between(rng, 0.4, 1) });
    }
    for (let i = 0; i < 4 + 13 * much; i++) {
      const [x, z, turn] = spot();
      this.add({ kind: MIST, x, h: h - 2, z, vx: Math.cos(turn) * between(rng, 4, 40), vh: between(rng, 50, 300) * (0.35 + 0.65 * much), vz: Math.sin(turn) * between(rng, 4, 30), r: between(rng, 7, 18), life: -rng() * 0.12, lasts: between(rng, 0.9, 2.3), seed: rng(), much: between(rng, 0.4, 1) * (0.4 + 0.6 * much) });
    }
    for (let i = 0; i < 9 * much; i++) {
      const [x, z, turn] = spot();
      this.add({ kind: GRIT, x, h, z, vx: Math.cos(turn) * between(rng, 0, 50), vh: between(rng, 50, 210), vz: Math.sin(turn) * between(rng, 0, 40), r: between(rng, 0.7, 1.7), life: 0, lasts: 1, seed: rng(), much: 1 });
    }
  }

  /** One drop that lets go of a rim. */
  drip(x: number, h: number, z: number): void {
    this.add({ kind: DROP, x, h, z, vx: 0, vh: -10, vz: 4, r: 0.9, life: 0, lasts: 0.8, seed: this.rng(), much: 1 });
  }
}
