/** Feathers that came loose (pure): thrown up, they turn over, rock down like a leaf and lie down in the plumage again. */
import { between, type Rng } from "../kit/rng";

/** As many as the shader's uniforms hold. */
export const MOST_LOOSE = 8;

export interface Loose {
  x: number;
  y: number;
  vx: number;
  vy: number;
  turn: number;
  /** Where it is in its rocking, radians. */
  rock: number;
  pace: number;
  lean: number;
  size: number;
  /** 1 black, 0 white. */
  dark: number;
  age: number;
  life: number;
}

export class Plucked {
  readonly list: Loose[] = [];
  constructor(private readonly rng: Rng, private readonly size: number) {}

  pluck(x: number, y: number, dark: number, way: { x: number; y: number }): void {
    const { rng } = this;
    if (this.list.length >= MOST_LOOSE) this.list.shift();
    this.list.push({
      x, y, vx: way.x, vy: way.y, turn: between(rng, -0.9, 0.9) - 1.2, rock: rng() * 6.3, pace: between(rng, 2.1, 3), lean: between(rng, 0.5, 0.85),
      size: between(rng, 0.8, 1.15), dark, age: 0, life: between(rng, 3.4, 4.6),
    });
  }

  step(dt: number): boolean {
    for (const f of this.list) {
      f.age += dt;
      f.rock += f.pace * dt;
      // Air holds the vane: it slides sideways while it rocks, and falls slowest at the turning points.
      const swing = Math.cos(f.rock);
      const slow = Math.exp(-dt * 2.6);
      f.vx = f.vx * slow + swing * 190 * this.size * dt;
      f.vy = f.vy * slow + (60 + 120 * Math.abs(swing)) * this.size * dt * 1.7;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.turn += (Math.sin(f.rock) * f.lean - 0.9 - f.turn) * (1 - Math.exp(-dt * 3));
    }
    for (let i = this.list.length - 1; i >= 0; i--) if (this.list[i].age >= this.list[i].life) this.list.splice(i, 1);
    return this.list.length > 0;
  }

  /** x, y, turn, size; then how wide it shows (it turns over), how much of it is there, dark or white. */
  numbers(): { at: number[]; how: number[] } {
    const at: number[] = [];
    const how: number[] = [];
    for (const f of this.list) {
      at.push(f.x, f.y, f.turn, f.size);
      how.push(0.42 + 0.58 * Math.abs(Math.cos(f.rock * 0.7 + 0.6)), Math.min(1, f.age * 9, (f.life - f.age) * 1.6), f.dark);
    }
    while (at.length < MOST_LOOSE * 4) at.push(0, 0, 0, 0);
    while (how.length < MOST_LOOSE * 3) how.push(0, 0, 0);
    return { at, how };
  }
}
