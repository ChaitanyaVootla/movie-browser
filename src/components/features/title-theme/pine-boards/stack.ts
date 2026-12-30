/** Planks that lie one behind the other, snap, fall and are pushed in again (pure). Css px and seconds. */
import type { Rng } from "../kit/rng";
import type { PlankPlace } from "./layout";

export const FULL = 6;
export const SLOTS = 13;
export const SLIVERS = 14;

interface Piece {
  x: number;
  y: number;
  turn: number;
  vx: number;
  vy: number;
  spin: number;
}
export interface Plank {
  seed: number;
  /** Place in the stack, 0 = in front; broken ones lie before all of it. */
  depth: number;
  /** Where it still is on its way in, <= 0. */
  slide: number;
  speed: number;
  wait: number;
  /** Where it snapped; null = whole. */
  crack: number | null;
  /** Seconds until a blow that has been struck reaches it. */
  blow: { in: number; x: number; power: number } | null;
  burnt: boolean;
  age: number;
  /** The end that stays in the wall, and the one that flies. */
  held: Piece;
  free: Piece;
}
export interface Sliver extends Piece {
  long: number;
}
export interface StackEvents {
  snapped: (x: number, power: number, last: boolean) => void;
  /** One came to a stop; `front` = the title's own. */
  arrived: (front: boolean) => void;
}

const still = (): Piece => ({ x: 0, y: 0, turn: 0, vx: 0, vy: 0, spin: 0 });

export class Stack {
  planks: Plank[] = [];
  slivers: Sliver[] = [];
  /** The free ends spring: css px at the right end. */
  flex = 0;
  private bounce = 0;

  constructor(private readonly at: PlankPlace, private readonly height: number, private readonly rng: Rng, private readonly on: StackEvents) {
    for (let i = 0; i < FULL; i++) this.planks.push(this.plank(i, 0, true));
  }

  private plank(depth: number, slide: number, burnt: boolean): Plank {
    return { seed: this.rng() * 50, depth, slide, speed: 0, wait: 0, crack: null, blow: null, burnt, age: 0, held: still(), free: still() };
  }
  /** Not broken and not about to be. */
  whole(): Plank[] {
    return this.planks.filter((p) => p.crack === null && !p.blow).sort((a, b) => a.depth - b.depth);
  }
  push(speed: number): void {
    this.bounce += speed;
  }

  /** Breaks the `n` in front at about x, one just after the other. Returns how many it hit. */
  strike(x: number, n: number, power: number): number {
    const { left, right, size } = this.at;
    const hit = this.whole().filter((p) => p.slide > -40).slice(0, n);
    hit.forEach((p, i) => {
      const off = i ? (this.rng() - 0.5) * 170 * size : 0;
      p.blow = { in: i * 0.055, x: Math.max(left + 60 + 70 * size, Math.min(right - 60 * size, x + off)), power };
    });
    return hit.length;
  }
  /** Pushes new ones in from the left until it is full again; `bare` = without the title, for now. */
  refill(bare: boolean): void {
    const have = this.whole().length;
    const far = -(this.at.right - this.at.left + 40);
    for (let i = FULL - 1; i >= have; i--) {
      const p = this.plank(i, far, !bare);
      p.wait = (FULL - 1 - i) * 0.13;
      this.planks.push(p);
    }
    this.trim();
  }
  /** Only so many can be drawn: what fell longest ago goes first, never a whole one. */
  private trim(): void {
    while (this.planks.length > SLOTS) {
      const old = this.planks.filter((p) => p.crack !== null).sort((a, b) => b.age - a.age)[0];
      if (!old) return;
      this.planks.splice(this.planks.indexOf(old), 1);
    }
  }
  burn(): void {
    for (const p of this.planks) if (p.crack === null) p.burnt = true;
  }

  private snap(p: Plank): void {
    const { rng } = this;
    const { size } = this.at;
    const blow = p.blow;
    if (!blow) return;
    p.blow = null;
    p.crack = blow.x;
    p.age = 0;
    const v = blow.power * Math.sqrt(size);
    p.free = { x: 0, y: 0, turn: 0, vx: (110 + 260 * rng()) * v, vy: -(150 + 210 * rng()) * v, spin: (1.1 + 2.4 * rng()) * (rng() < 0.75 ? 1 : -1) };
    p.held = { x: 0, y: 0, turn: 0, vx: 0, vy: 0, spin: (0.7 + 0.5 * rng()) * v };
    for (let i = 0; i < 4 + Math.round(3 * blow.power); i++) {
      const y = this.at.top + rng() * (this.at.bottom - this.at.top);
      this.slivers.push({ x: blow.x + (rng() - 0.5) * 30, y, turn: (rng() - 0.5) * 0.9, vx: (rng() - 0.4) * 760 * v, vy: -(120 + 420 * rng()) * v, spin: (rng() - 0.5) * 22, long: (9 + 26 * rng() ** 2) * size });
    }
    if (this.slivers.length > SLIVERS) this.slivers.splice(0, this.slivers.length - SLIVERS);
    this.bounce += 260 * blow.power;
    this.on.snapped(blow.x, blow.power, this.whole().length === 0 && !this.planks.some((o) => o.blow));
  }

  /** True while something moves. */
  step(dt: number): boolean {
    const { at } = this;
    const falls = 2300 * Math.sqrt(at.size);
    let moving = false;
    for (const p of this.planks) {
      if (p.blow && (p.blow.in -= dt) <= 0) this.snap(p);
      if (p.blow) moving = true;
      if (p.crack !== null) {
        moving = true;
        p.age += dt;
        const { free, held } = p;
        free.vy += falls * dt;
        free.x += free.vx * dt;
        free.y += free.vy * dt;
        free.turn += free.spin * dt;
        // The stump whips, then somebody pulls it out.
        held.spin += (-held.turn * 420 - held.spin * 9) * dt;
        held.turn += held.spin * dt;
        if (p.age > 0.16) held.vx -= 5200 * dt;
        held.x += held.vx * dt;
      } else if (p.slide < 0) {
        moving = true;
        if ((p.wait -= dt) > 0) continue;
        // Shoved hard, it brakes at the end.
        p.speed = Math.max(260, Math.min(3600, -p.slide * 7.5));
        p.slide = Math.min(0, p.slide + p.speed * dt);
        if (p.slide === 0) {
          this.bounce += 70;
          this.on.arrived(p.depth < 0.5);
        }
      }
    }
    this.planks = this.planks.filter((p) => p.crack === null || p.free.y < this.height + 260 || p.held.x > -(at.right - at.left) - 60);
    this.whole().forEach((p, i) => {
      const off = i - p.depth;
      if (Math.abs(off) < 0.004) p.depth = i;
      else {
        p.depth += off * Math.min(1, dt * 11);
        moving = true;
      }
    });
    for (const s of this.slivers) {
      s.vy += falls * 0.8 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.turn += s.spin * dt;
    }
    this.slivers = this.slivers.filter((s) => s.y < this.height + 40);
    const n = Math.max(1, Math.ceil(dt * 240));
    for (let i = 0; i < n; i++) {
      this.bounce += (-this.flex * 2600 - this.bounce * 9) * (dt / n);
      this.flex += this.bounce * (dt / n);
    }
    if (Math.abs(this.flex) < 0.04 && Math.abs(this.bounce) < 3) this.flex = this.bounce = 0;
    return moving || this.slivers.length > 0 || this.flex !== 0;
  }
}
