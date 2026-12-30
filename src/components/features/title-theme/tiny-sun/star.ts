/** The little sun as a body (pure): it hangs on a soft spring, burns, swells and goes out. */
import { clamp, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

export const LOOPS = 7;

export interface Loop {
  /** Where on the rim (radians), half as wide, as high (radii), how bright now. */
  at: number;
  wide: number;
  high: number;
  much: number;
  age: number;
  life: number;
  full: number;
}
/** Where the sun may go. */
export interface Room {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export class Star implements Point {
  x: number;
  y: number;
  vx = 0;
  vy = 0;
  /** Size and brightness now, and where they go to: 1 = as always. */
  size = 1;
  heat = 1;
  toSize = 1;
  toHeat = 1;
  /** How fast it burns: 1 while something goes on, 0 at rest. */
  pace = 1;
  burn = 40;
  private left = 0;
  readonly loops: Loop[];

  constructor(readonly home: Point, readonly r: number, private readonly room: Room, private readonly rng: Rng, private readonly awake: number) {
    [this.x, this.y] = [home.x, home.y];
    this.left = awake;
    // From the first picture on there are arches on its rim.
    this.loops = Array.from({ length: LOOPS }, (_, i) => this.loop(-2.3 + (i * Math.PI * 2) / LOOPS + between(rng, -0.25, 0.25), between(rng, 0.16, 0.42), between(rng, 3, 9)));
    this.loops.forEach((l) => (l.age = l.life * between(rng, 0.25, 0.6)));
  }

  private loop(at: number, high: number, life: number): Loop {
    return { at, wide: high * between(this.rng, 0.55, 0.95), high, much: 0, age: 0, life, full: between(this.rng, 0.7, 1) };
  }

  /** Something happens: it burns at full pace again. */
  wake(seconds = this.awake): void {
    this.left = Math.max(this.left, seconds);
  }
  /** A great arch towards `at`; the weakest one gives way. */
  erupt(at: number, high: number, life: number): void {
    let i = 0;
    this.loops.forEach((l, k) => (i = l.much * l.high < this.loops[i].much * this.loops[i].high ? k : i));
    this.loops[i] = { ...this.loop(at, high, life), full: 1.5 };
    this.wake(life + 2);
  }
  /** `to`: where a hand holds it. True while it lives. */
  step(dt: number, to: Point | null): boolean {
    const { room, home } = this;
    const [tx, ty] = to ? [clamp(to.x, room.left, room.right), clamp(to.y, room.top, room.bottom)] : [home.x, home.y];
    const [stiff, damp] = to ? [120, 15] : [26, 5.4];
    this.vx += ((tx - this.x) * stiff - this.vx * damp) * dt;
    this.vy += ((ty - this.y) * stiff - this.vy * damp) * dt;
    this.x = clamp(this.x + this.vx * dt, room.left, room.right);
    this.y = clamp(this.y + this.vy * dt, room.top, room.bottom);
    if (to) this.wake();
    this.left -= dt;
    const settled = this.left <= 0 && Math.hypot(this.vx, this.vy) < 1 && Math.hypot(this.x - home.x, this.y - home.y) < 0.6 && Math.abs(this.size - this.toSize) < 0.004;
    // It never stops with a jerk: it burns slower and slower.
    this.pace += ((settled ? 0 : 1) - this.pace) * Math.min(1, dt * (settled ? 1.1 : 5));
    if (settled && this.pace < 0.02) {
      this.pace = 0;
      return false;
    }
    const t = dt * this.pace;
    this.burn += t;
    this.size += (this.toSize - this.size) * Math.min(1, dt * (this.toSize < 0.3 ? 9 : 4.5));
    this.heat += (this.toHeat - this.heat) * Math.min(1, dt * 7);
    this.loops.forEach((l, i) => {
      l.age += t;
      const k = l.age / l.life;
      l.much = l.full * clamp(Math.min(k * 7, (1 - k) * 2.6), 0, 1);
      if (k >= 1) this.loops[i] = this.loop(l.at + between(this.rng, 0.5, 1.4), between(this.rng, 0.14, 0.44), between(this.rng, 4, 9));
    });
    return true;
  }
}
