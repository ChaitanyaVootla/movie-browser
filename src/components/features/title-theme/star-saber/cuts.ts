/** What the blade leaves behind: glowing lines in rock and letters that cool slowly, and the sparks off them. Pure. */
import { clamp, type Rng } from "../kit";

export type Stuff = "rock" | "ink";

export interface CutPoint {
  x: number;
  y: number;
  /** Seconds, on the play's clock. */
  born: number;
  /** Half the molten width, px. */
  w: number;
}
export interface Cut {
  stuff: Stuff;
  points: CutPoint[];
}
export interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  born: number;
  life: number;
  /** Where it meets the ground. */
  floor: number;
  size: number;
}

/** Seconds until a line is only a scar, and until the scar has closed. */
export const COOL = { rock: { cold: 7, gone: 13 }, ink: { cold: 1.7, gone: 2.6 } } as const;
const MOST_CUTS = 14;
const MOST_POINTS = 170;
export const MOST_SPARKS = 130;
const GAP = 3;

let made = 0;
export class Marks {
  /** A new play has new marks. */
  readonly id = ++made;
  cuts: Cut[] = [];
  sparks: Spark[] = [];
  /** Goes up whenever a line of this stuff changes: its ribbons are built anew only then. */
  readonly changed = { rock: 0, ink: 0 };
  /** The line that is being cut now, by stuff. */
  private open: { rock: Cut | null; ink: Cut | null } = { rock: null, ink: null };
  private owed = 0;

  constructor(private rng: Rng) {}

  /** The blade is at (x, y) in this stuff. `scale` = px of the look, 1 on a desktop. */
  cut(stuff: Stuff, x: number, y: number, now: number, scale: number, speed: number): void {
    let c = this.open[stuff];
    const last = c?.points.at(-1);
    this.changed[stuff]++;
    const want = clamp(2.9 - speed / 2600, 1.7, 2.9) * scale;
    if (c && last && Math.hypot(x - last.x, y - last.y) < GAP) {
      // It stays: the pool grows.
      if (now - last.born < 0.5) last.w = Math.min(last.w + 0.06 * scale, 7 * scale);
      last.born = now;
      return;
    }
    if (!c || !last || c.points.length >= MOST_POINTS || Math.hypot(x - last.x, y - last.y) > 190 * scale) {
      const on = last && c && c.points.length >= MOST_POINTS ? [{ ...last }] : [];
      c = { stuff, points: on };
      this.open[stuff] = c;
      this.cuts.push(c);
      if (this.cuts.length > MOST_CUTS) {
        const old = this.cuts.shift();
        if (old) this.changed[old.stuff]++;
      }
    }
    c.points.push({ x, y, born: now, w: want });
  }
  lift(stuff: Stuff): void {
    this.open[stuff] = null;
  }
  /** Throws sparks from (x, y): `many` a second, along the blade's way (vx, vy). */
  spray(x: number, y: number, vx: number, vy: number, many: number, dt: number, now: number, floor: number, scale: number): void {
    this.owed += many * dt;
    const { rng } = this;
    while (this.owed >= 1) {
      this.owed -= 1;
      if (this.sparks.length >= MOST_SPARKS) continue;
      const a = -Math.PI / 2 + (rng() - 0.5) * 2.5;
      const v = (90 + 330 * rng() * rng()) * scale;
      this.sparks.push({ x, y, vx: Math.cos(a) * v + vx * 0.14 * rng(), vy: Math.sin(a) * v + vy * 0.1 * rng(), born: now, life: 0.28 + 0.75 * rng() * rng(), floor: floor + rng() * 26 * scale, size: 0.65 + 0.6 * rng() });
    }
  }
  step(dt: number, now: number, scale: number): void {
    for (const s of this.sparks) {
      s.vy += 900 * scale * dt;
      s.vx *= 1 - 0.7 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.y > s.floor && s.vy > 0) {
        s.y = s.floor;
        s.vy *= -0.34;
        s.vx *= 0.55;
      }
    }
    this.sparks = this.sparks.filter((s) => now - s.born < s.life);
    this.cuts = this.cuts.filter((c) => {
      const end = c.points.at(-1);
      const stays = end !== undefined && now - end.born < COOL[c.stuff].gone;
      if (!stays) this.changed[c.stuff]++;
      return stays;
    });
  }
  /** The newest line's age in its own cooling, 0 = white hot, 1 = cold; 2 = nothing there. */
  heat(now: number): number {
    return Math.min(2, ...this.cuts.map((c) => (now - (c.points.at(-1)?.born ?? -99)) / COOL[c.stuff].cold));
  }
}
