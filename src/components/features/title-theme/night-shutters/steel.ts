/** Where the window stands in the hero, how the heavy shutter moves, and the dents it keeps for a while (all pure). */
import { clamp } from "../kit/geometry";
import type { SurfaceScene } from "../kit/surface";

/** The window for a hero: the steel between `left` and `right`, the wall up to `end`; there he walks. */
export function windowOf(s: SurfaceScene) {
  const k = clamp(s.ink.width / 500, 0.6, 1.35);
  const inkRight = s.ink.left + s.ink.width;
  const foot = s.ink.top + s.ink.height;
  if (s.phone) return { k, left: 0, right: s.width, corner: s.width, end: s.width, top: s.ink.top - 25 * k, bar: 0, above: s.ink.top - 400 * k, below: foot + 17 * k, foot, chain: null };
  const him = Math.min(...s.people.map((p) => p.x), s.width * 0.8);
  const room = Math.max(24, him - inkRight);
  const right = inkRight + Math.min(44 * k, room * 0.3);
  const end = Math.max(Math.min(right + 122 * k, inkRight + room - 9 * k, s.width), right + 5);
  // The front of the house, then round its corner the side that goes back to where he walks.
  const corner = end - Math.min(32 * k, (end - right) * 0.6);
  const top = Math.min(76, s.ink.top - 66 * k);
  const above = s.ink.top - 17 * k;
  return {
    k, right, corner, end, top, above, foot,
    left: s.ink.left - Math.min(34 * k, s.ink.left - 8),
    bar: (top + above) / 2 + 3 * k,
    below: foot + 19 * k,
    chain: corner - right > 50 * k ? { x: right + (corner - right) * 0.52, top: top - 40 * k, end: foot - 6 * k } : null,
  };
}
export type Window = ReturnType<typeof windowOf>;

/** Something heavy in rails: a hand lifts it slowly, let go it falls and hits the sill a few times. Heights in px. */
export class Weight {
  y = 0;
  private v = 0;
  /** Where the hand wants it; null = nobody holds it. */
  hold: number | null = null;

  constructor(private readonly most: number, private readonly pull: number) {}

  /** One step; returns how fast it hit (0 = it did not). */
  step(dt: number): number {
    let hit = 0;
    for (let left = Math.min(dt, 0.05); left > 1e-6; left -= 1 / 240) {
      const h = Math.min(left, 1 / 240);
      if (this.hold !== null) {
        this.v += ((clamp(this.hold, 0, this.most) - this.y) * 190 - this.v * 20) * h;
      } else if (this.y > 0 || this.v > 0) this.v -= this.pull * h;
      this.y = Math.min(this.y + this.v * h, this.most * 1.08);
      if (this.y > 0) continue;
      this.y = 0;
      if (this.v < 0) {
        hit = Math.max(hit, -this.v);
        this.v = -this.v > this.pull * 0.05 ? -this.v * 0.3 : 0;
      }
    }
    return hit;
  }

  kick(speed: number) {
    this.v += speed;
  }

  get still() {
    return this.hold === null && this.y === 0 && this.v === 0;
  }
}

export interface Dent { x: number; y: number; r: number; deep: number; born: number; until: number }

/** How deep a dent is at `now`: there at once, springs a little, and eases out from `until` on. */
export function deepAt(d: Dent, now: number): number {
  const t = now - d.born;
  if (t <= 0) return 0;
  const goes = clamp((now - d.until) / 2.6, 0, 1);
  return d.deep * (1 - Math.exp(-t * 60)) * (1 + 0.22 * Math.exp(-t * 9) * Math.cos(t * 42)) * (1 - goes * goes * (3 - 2 * goes));
}
