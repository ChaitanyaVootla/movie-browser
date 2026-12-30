/** X-ray plate: the films in the hand, the contrast medium, and the seconds in which the picture comes to life. Pure. */
import { clamp, type Point } from "../kit/geometry";
import type { Film } from "./layout";

export interface Loose {
  /** How far from its place, how fast. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  tilt: number;
  spin: number;
  lift: number;
  /** Seconds until it slides home. */
  stay: number;
}
export interface Drop extends Point {
  /** 1 fresh .. 0 washed out. */
  s: number;
}
export const DROPS = 20;
export const FLUSHES = 3;
/** A flush is through after this many seconds. */
const THROUGH = 4.2;
const ALIVE = 6.2;

const ease = (v: number) => {
  const t = clamp(v, 0, 1);
  return t * t * (3 - 2 * t);
};

export class Films {
  readonly loose: Loose[] = [0, 1, 2, 3].map(() => ({ x: 0, y: 0, vx: 0, vy: 0, tilt: 0, spin: 0, lift: 0, stay: 0 }));
  drops: Drop[] = [];
  /** Ages of the contrast medium on its way, in seconds; large when none. */
  flushes: number[] = Array.from({ length: FLUSHES }, () => 99);
  /** The film in the hand: 1 to 3, 0 for the big one, -1 for none. */
  held = -1;
  private dip = 9;
  private shown = -1;
  private alive = -1;

  constructor(private readonly homes: readonly Film[], private readonly show: Point) {}

  private under(p: Point): number {
    for (const i of [1, 3, 2]) {
      const [f, l] = [this.homes[i], this.loose[i]];
      if (Math.abs(p.x - f.x - l.x) < f.hx + 6 && Math.abs(p.y - f.y - l.y) < f.hy + 6) return i;
    }
    return 0;
  }

  /** The hand takes what lies under it. On the big film it leaves contrast medium in the vessels. */
  stroke(a: Point, b: Point, speed: number): void {
    if (this.held < 0) {
      this.held = this.under(a);
      if (this.held === 0 && this.homes[0].x < -999) this.held = Math.hypot(a.x - this.homes[1].x, a.y - this.homes[1].y) < Math.hypot(a.x - this.homes[2].x, a.y - this.homes[2].y) ? 1 : 2;
    }
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    if (this.held > 0) {
      const l = this.loose[this.held];
      this.shown = this.held === 1 ? -1 : this.shown;
      l.x += dx;
      l.y += dy;
      l.vx = l.vx * 0.5 + clamp(dx * 14, -900, 900);
      l.vy = l.vy * 0.5 + clamp(dy * 14, -900, 900);
      l.spin += dx * 0.012;
      l.stay = 1.1;
      return;
    }
    const n = Math.max(1, Math.min(8, Math.ceil(Math.hypot(dx, dy) / 46)));
    for (let i = 1; i <= n; i++) this.drops.push({ x: a.x + (dx * i) / n, y: a.y + (dy * i) / n, s: Math.min(1, 0.62 + speed / 2200) });
    if (this.drops.length > DROPS) this.drops.splice(0, this.drops.length - DROPS);
    // The draught of the hand moves the loose films a little.
    const over = this.under(b);
    if (over > 0) {
      this.loose[over].vx += dx * 3;
      this.loose[over].spin += dx * 0.01;
      this.loose[over].stay = Math.max(this.loose[over].stay, 0.4);
    }
  }

  brush(x: number, y: number, vx: number): boolean {
    const i = this.under({ x, y });
    if (i < 1) return false;
    this.loose[i].spin += clamp(vx * 0.00035, -0.12, 0.12);
    return true;
  }

  flush(): void {
    this.flushes = [0, ...this.flushes.slice(0, FLUSHES - 1)];
  }
  /** The tubes blink once, not more often than every second. */
  blink(): void {
    if (this.dip > 1) this.dip = 0;
  }
  tap(p: Point): void {
    const near = this.under(p) || (Math.abs(p.x - this.homes[1].x) < Math.abs(p.x - this.homes[2].x) ? 1 : 2);
    this.loose[near].spin += p.x < this.homes[near].x ? 0.5 : -0.5;
    this.loose[near].vy -= 60;
    this.loose[near].stay = Math.max(this.loose[near].stay, 0.2);
  }
  /** The slices of the head are held up over the title. */
  hold(): void {
    this.shown = 0;
  }
  wake(): void {
    if (this.alive < 0) this.alive = 0;
    this.shown = -1;
  }
  get busy(): boolean {
    return this.alive >= 0;
  }

  /** 0..1 how much alive, breath 0..1, beat 0..1, seconds. */
  life(): { much: number; breath: number; beat: number; t: number } {
    const t = this.alive;
    if (t < 0) return { much: 0, breath: 0, beat: 0, t: 0 };
    const much = ease(t / 0.7) * (1 - ease((t - ALIVE + 1.1) / 1.1));
    const p = (t * 1.15) % 1;
    return { much, breath: (0.5 - 0.5 * Math.cos((t / 2.6) * Math.PI * 2)) * much, beat: (Math.exp(-(((p - 0.12) / 0.07) ** 2)) + 0.55 * Math.exp(-(((p - 0.36) / 0.08) ** 2))) * much, t };
  }
  power(): number {
    const d = this.dip;
    const dark = d < 0.09 ? d / 0.09 : Math.exp(-(d - 0.09) * 5) * (0.75 + 0.25 * Math.cos((d - 0.09) * 26));
    return (1 - 0.62 * clamp(dark, 0, 1)) * (1 - 0.3 * this.life().much);
  }

  step(dt: number): boolean {
    let moves = this.dip < 1.6 || this.alive >= 0;
    this.dip += dt;
    this.flushes = this.flushes.map((t) => (t > THROUGH ? 99 : t + dt));
    if (this.flushes.some((t) => t < 90)) moves = true;
    this.drops.forEach((d) => (d.s -= dt / 3.2));
    this.drops = this.drops.filter((d) => d.s > 0);
    if (this.drops.length) moves = true;
    if (this.alive >= 0) {
      const before = Math.floor(this.alive * 1.15 - 0.1);
      this.alive += dt;
      if (this.alive < ALIVE - 1.6 && Math.floor(this.alive * 1.15 - 0.1) > before) this.flush();
      if (this.alive > ALIVE) this.alive = -1;
    }
    if (this.shown >= 0) {
      this.shown += dt;
      if (this.shown > 2.3) this.shown = -1;
    }
    this.loose.forEach((l, i) => {
      if (i === 0) return;
      const held = this.held === i;
      const up = i === 1 && this.shown >= 0;
      l.stay -= dt;
      const [tx, ty] = up ? [this.show.x - this.homes[1].x, this.show.y - this.homes[1].y] : [0, 0];
      const pull = up ? 34 : l.stay > 0 ? 0 : 13;
      const slow = up ? 9.5 : l.stay > 0 ? 3.4 : 6.6;
      if (!held) {
        l.vx += (pull * (tx - l.x) - slow * l.vx) * dt;
        l.vy += (pull * (ty - l.y) - slow * l.vy) * dt;
        l.x += l.vx * dt;
        l.y += l.vy * dt;
      } else {
        l.vx *= Math.exp(-dt * 9);
        l.vy *= Math.exp(-dt * 9);
      }
      l.spin += (-42 * (l.tilt - clamp(l.vx * 0.00022, -0.16, 0.16)) - 4.2 * l.spin) * dt;
      l.tilt = clamp(l.tilt + l.spin * dt, -0.4, 0.4);
      const far = Math.hypot(l.x, l.y);
      const to = held || up ? 1 : clamp(far / 60, 0, 1);
      l.lift += (to - l.lift) * (1 - Math.exp(-dt * 7));
      if (held || up || far > 0.3 || Math.abs(l.vx) + Math.abs(l.vy) > 2 || Math.abs(l.tilt) > 0.0008 || Math.abs(l.spin) > 0.006 || l.lift > 0.004) moves = true;
      else Object.assign(l, { x: 0, y: 0, vx: 0, vy: 0, tilt: 0, spin: 0, lift: 0 });
    });
    return moves;
  }
}
