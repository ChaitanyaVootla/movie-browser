/** Sea tail: what the water does: rings, drops, the walls of water she throws up. Pure. */
import { between, type Rng } from "../kit";
import { RINGS } from "./water.glsl";

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** Seconds left, and how many there were. */
  left: number;
  life: number;
  white: number;
  soft: number;
  /** Where the water is under it. */
  floor: number;
}
export interface Crown {
  x: number;
  y: number;
  age: number;
  size: number;
  seed: number;
}
export const MOST_DROPS = 1100;
const RING_LIFE = 4.6;
export const CROWN_LIFE = 1.35;

export class Sea {
  /** x, y, age, strength for each ring. */
  readonly rings = new Float32Array(RINGS * 4);
  drops: Drop[] = [];
  crowns: Crown[] = [];
  /** The torn white where something struck: place, size, how much. */
  foam = { x: 0, y: 0, size: 0, much: 0 };
  /** The water's own time, and how fast it runs: it comes to rest slowly. */
  flow = 3.7;
  private pace = 0;

  constructor(private readonly rng: Rng, private readonly k: number, private readonly letters: (x: number, y: number) => number, private readonly onLetters: () => void) {}

  ring(x: number, y: number, much: number): void {
    let at = 0;
    for (let i = 0; i < RINGS; i++) {
      const r = this.rings;
      if (r[i * 4 + 3] <= 0) {
        at = i;
        break;
      }
      // The weakest and oldest gives way.
      if (r[i * 4 + 3] * (RING_LIFE - r[i * 4 + 2]) < r[at * 4 + 3] * (RING_LIFE - r[at * 4 + 2])) at = i;
    }
    this.rings.set([x, y, 0, much], at * 4);
  }

  /** Drops thrown from a place: `angle` -PI / 2 is up. */
  spray(n: number, x: number, y: number, o: { wide: number; speed: number; angle: number; spread: number; size: number; floor: number; soft?: number; life?: number }): void {
    const { rng } = this;
    for (let i = 0; i < n; i++) {
      const a = o.angle + (rng() + rng() - 1) * o.spread;
      const v = o.speed * between(rng, 0.25, 1.1);
      const life = (o.life ?? 1.6) * between(rng, 0.7, 1.3);
      this.drops.push({ x: x + (rng() - 0.5) * o.wide, y: y + (rng() - 0.5) * 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: o.size * (0.35 + 0.9 * rng() ** 2.4), left: life, life, white: between(rng, 0.55, 1.15), soft: o.soft ?? 0, floor: o.floor + (rng() - 0.35) * 26 * this.k });
    }
    if (this.drops.length > MOST_DROPS) this.drops.splice(0, this.drops.length - MOST_DROPS);
  }

  /** Something heavy hits the water. */
  strike(x: number, y: number, size: number, toward: number): void {
    const { rng } = this;
    this.crowns = [...this.crowns.slice(-2), { x, y, age: 0, size, seed: Math.floor(rng() * 90) }];
    this.foam = { x, y, size: size * 1.05, much: 1 };
    this.ring(x, y, 1.5);
    const up = -Math.PI / 2;
    const v = Math.sqrt(size) * 52;
    const k = this.k;
    // Fine spray first, a few heavy drops, then the mist that hangs in the light.
    this.spray(330, x, y - 4, { wide: size * 0.8, speed: v * 1.05, angle: up + toward * 0.3, spread: 0.62, size: 1.15 * k, floor: y });
    this.spray(210, x, y - 6, { wide: size * 1.1, speed: v * 0.66, angle: up, spread: 1.3, size: 0.9 * k, floor: y });
    this.spray(34, x, y - 4, { wide: size * 0.7, speed: v * 0.95, angle: up + toward * 0.36, spread: 0.7, size: 2.0 * k, floor: y });
    this.spray(46, x, y - size * 0.1, { wide: size * 1.1, speed: v * 0.52, angle: up, spread: 0.7, size: 21 * k, floor: y + 60, soft: 1, life: 1.3 });
  }

  /** True while anything moves. `awake`: she moves. */
  step(dt: number, awake: boolean): boolean {
    let busy = awake;
    const { rings } = this;
    for (let i = 0; i < RINGS; i++) {
      if (rings[i * 4 + 3] <= 0) continue;
      rings[i * 4 + 2] += dt;
      if (rings[i * 4 + 2] > RING_LIFE) rings[i * 4 + 3] = 0;
      else busy = true;
    }
    const g = 900 * this.k;
    for (const d of this.drops) {
      d.left -= dt;
      const slow = Math.exp(-dt * (d.soft ? 1.9 : 0.35));
      d.vx *= slow;
      d.vy = d.vy * slow + g * (d.soft ? 0.32 : 1) * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y > d.floor && d.vy > 0) d.left = Math.min(d.left, 0);
      else if (!d.soft && d.r > 1 && this.letters(d.x, d.y) < 0) {
        this.onLetters();
        if (this.rng() < 0.3) d.left = 0;
      }
    }
    this.drops = this.drops.filter((d) => d.left > 0);
    for (const c of this.crowns) c.age += dt;
    this.crowns = this.crowns.filter((c) => c.age < CROWN_LIFE);
    if (this.foam.much > 0) {
      this.foam.much = Math.max(0, this.foam.much - dt * 0.42);
      this.foam.size += dt * 26 * this.k;
    }
    busy ||= this.drops.length > 0 || this.crowns.length > 0 || this.foam.much > 0;
    this.pace += ((busy ? 1 : 0) - this.pace) * (1 - Math.exp(-dt * (busy ? 5 : 1.5)));
    if (!busy && this.pace < 0.03) this.pace = 0;
    this.flow += dt * this.pace;
    return busy || this.pace > 0;
  }
}
