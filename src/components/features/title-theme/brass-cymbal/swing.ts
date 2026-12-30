/** How the cymbal hangs and rocks (pure). Screen space: x right, y down, z towards us. */
import { clamp, type Point } from "../kit/geometry";

export type Vec3 = readonly [number, number, number];
export interface Basis {
  /** On the plate to the right, on the plate towards us, off the plate. */
  u: Vec3;
  v: Vec3;
  n: Vec3;
}

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a: Vec3, b: Vec3, k: number): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** `rise`: how far we look down on it (0 = along its edge), `roll`: turned in the picture. Radians. */
export function hung(rise: number, roll: number): Basis {
  const [c, s] = [Math.cos(roll), Math.sin(roll)];
  const turn = ([x, y, z]: Vec3): Vec3 => [x * c - y * s, x * s + y * c, z];
  return { u: turn([1, 0, 0]), v: turn([0, Math.sin(rise), Math.cos(rise)]), n: turn([0, -Math.cos(rise), Math.sin(rise)]) };
}

/** The same plate leaning by (x, y) to its own right and towards us. */
export function leaning(b: Basis, x: number, y: number): Basis {
  const n = unit(add(add(b.n, b.u, x), b.v, y));
  const u = unit(add(b.u, n, -dot(b.u, n)));
  const v = unit(add(add(b.v, n, -dot(b.v, n)), u, -dot(b.v, u)));
  return { u, v, n };
}

/** Where a point of the screen (from the middle of the plate) lies on the plate, as if it were flat; same unit as `d`. */
export function onPlate(b: Basis, d: Point): Point {
  const det = b.u[0] * b.v[1] - b.v[0] * b.u[1] || 1e-6;
  return { x: (d.x * b.v[1] - b.v[0] * d.y) / det, y: (b.u[0] * d.y - d.x * b.u[1]) / det };
}
export const onScreen = (b: Basis, q: Point): Point => ({ x: b.u[0] * q.x + b.v[0] * q.y, y: b.u[1] * q.x + b.v[1] * q.y });

const STEP = 1 / 240;
const TURNS = 1.05 * Math.PI * 2;
const MOST = 0.3;

/** It hangs on a felt: pushed anywhere it goes down there, let go it rocks on, ever less, a little round. */
export class Swing {
  x = 0;
  y = 0;
  private vx = 0;
  private vy = 0;
  private held: Point | null = null;
  private left = 0;
  private owed = 0;

  /** The hand holds it down by this much for the next moment. */
  hold(x: number, y: number): void {
    this.held = { x: clamp(x, -MOST, MOST), y: clamp(y, -MOST, MOST) };
    this.left = 0.14;
  }
  /** A stick lands: it swings out about this far. */
  hit(x: number, y: number): void {
    this.vx += x * TURNS;
    this.vy += y * TURNS;
  }
  /** Somebody grabs it: it stands still at once. */
  choke(): void {
    this.x = this.y = this.vx = this.vy = 0;
    this.held = null;
  }
  /** True while it moves. */
  step(dt: number): boolean {
    this.owed = Math.min(this.owed + dt, 0.1);
    for (; this.owed >= STEP; this.owed -= STEP) {
      if ((this.left -= STEP) <= 0) this.held = null;
      const [tx, ty] = this.held ? [this.held.x, this.held.y] : [0, 0];
      const [k, slow] = this.held ? [260, 26] : [TURNS * TURNS, 1.35];
      const ax = -k * (this.x - tx) - slow * this.vx + 0.9 * this.vy;
      const ay = -k * (this.y - ty) - slow * this.vy - 0.9 * this.vx;
      this.vx += ax * STEP;
      this.vy += ay * STEP;
      this.x = clamp(this.x + this.vx * STEP, -MOST * 1.2, MOST * 1.2);
      this.y = clamp(this.y + this.vy * STEP, -MOST * 1.2, MOST * 1.2);
    }
    const moves = this.held !== null || Math.hypot(this.x, this.y) > 0.0009 || Math.hypot(this.vx, this.vy) > 0.006;
    if (!moves) this.choke();
    return moves;
  }
}
