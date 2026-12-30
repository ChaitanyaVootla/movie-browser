/** The wall (pure): thousands of cubes on springs. Hands push them in, rings run through them and may change what they show. */
import type { Rng } from "../kit/rng";

/** What the wall shows, a number for each cube. */
export interface Pose {
  /** How far it stands out, css px. */
  high: Float32Array;
  /** 1 a letter, -1 no cube here, else 0..0.9 how much light of the letters falls on it. */
  show: Float32Array;
  /** Colour of light + how much of it (0..0.95); 0 = its own. */
  dye: Float32Array;
}

export interface Ring {
  x: number;
  y: number;
  /** Css px/s. */
  speed: number;
  /** Css px/s a cube is thrown up with, and how much light it gets. */
  kick: number;
  light: number;
  kind: number;
  /** It ends here, css px. */
  reach: number;
  /** Cubes it has passed show this from then on. */
  pose?: Pose;
}

/** Steps that rise round a point, one after the other, and go down again. */
interface Stairs {
  x: number;
  y: number;
  steps: number;
  /** Width and height of a step, css px. */
  wide: number;
  high: number;
  at: number;
  stay: number;
  kind: number;
}

export const newPose = (n: number): Pose => ({ high: new Float32Array(n), show: new Float32Array(n), dye: new Float32Array(n) });

/** As low as this there is no cube. */
const NOTHING = -1e4;
const SPRING = 210;
const DRAG = 7.5;
/** Pushed in: it follows the hand at once. */
const PUSH_SPRING = 1500;
const PUSH_DRAG = 62;
/** Light goes out quickly in a ring, slowly where a hand was. */
const DIM = 6.5;
const DIM_HELD = 1.6;

export class Cubes {
  readonly z: Float32Array;
  readonly light: Float32Array;
  readonly dye: Float32Array;
  readonly show: Float32Array;
  /** The highest and the lowest cube. */
  top = 0;
  low = 0;
  private readonly v: Float32Array;
  private readonly high: Float32Array;
  private readonly keep: Float32Array;
  private readonly deep: Float32Array;
  private readonly hold: Float32Array;
  private rings: (Ring & { r: number })[] = [];
  private stairs: (Stairs & { t: number })[] = [];
  private clock = 0;

  /** `calm`: 0..1 for each cube, how freely it moves and shines (little under the texts). */
  constructor(readonly cols: number, readonly rows: number, readonly size: number, readonly left: number, readonly up: number, pose: Pose, private readonly free: Float32Array, private readonly rng: Rng) {
    const n = cols * rows;
    this.z = Float32Array.from(pose.high);
    this.high = Float32Array.from(pose.high);
    this.show = Float32Array.from(pose.show);
    this.dye = Float32Array.from(pose.dye);
    this.keep = Float32Array.from(pose.dye);
    this.light = new Float32Array(n);
    this.v = new Float32Array(n);
    this.deep = new Float32Array(n);
    this.hold = new Float32Array(n);
    this.measure();
  }

  private measure(): void {
    let [top, low] = [0, 0];
    for (let i = 0; i < this.z.length; i++) {
      if (this.show[i] < 0) continue;
      if (this.z[i] > top) top = this.z[i];
      if (this.z[i] < low) low = this.z[i];
    }
    [this.top, this.low] = [top, low];
  }

  /** A hand from a to b, `r` css px wide to each side: the cubes go `deep` in and come back one by one. */
  push(ax: number, ay: number, bx: number, by: number, r: number, deep: number, kind: number, hold = 0.45): void {
    const { size, cols, rows, left, up } = this;
    const reach = r + size * 2.5;
    const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - reach - left) / size));
    const x1 = Math.min(cols - 1, Math.ceil((Math.max(ax, bx) + reach - left) / size));
    const y0 = Math.max(0, Math.floor((Math.min(ay, by) - reach - up) / size));
    const y1 = Math.min(rows - 1, Math.ceil((Math.max(ay, by) + reach - up) / size));
    const [ex, ey] = [bx - ax, by - ay];
    const long = ex * ex + ey * ey;
    for (let j = y0; j <= y1; j++) {
      for (let i = x0; i <= x1; i++) {
        const k = j * cols + i;
        if (this.show[k] < 0) continue;
        const [px, py] = [left + (i + 0.5) * size - ax, up + (j + 0.5) * size - ay];
        const t = long > 0 ? Math.max(0, Math.min(1, (px * ex + py * ey) / long)) : 0;
        const d = Math.hypot(px - ex * t, py - ey * t) / r;
        if (d < 1) {
          // Deepest in the middle, in whole steps.
          const much = Math.ceil((1 - d * d) * 4) / 4;
          // Letters give way less: the title stays a title.
          this.deep[k] = Math.max(this.hold[k] > 0 ? this.deep[k] : 0, deep * much * (this.show[k] === 1 ? 0.55 : 1));
          this.hold[k] = Math.max(this.hold[k], hold * (0.7 + 0.5 * much) + 0.5 * this.rng());
          this.shine(k, 0.9 * much, kind);
        } else if (this.hold[k] <= 0 && d < 1 + (2.5 * size) / r) this.v[k] += 34 * this.free[k];
      }
    }
  }

  ring(ring: Ring): void {
    this.rings.push({ ...ring, r: 0 });
  }

  climb(stairs: Stairs): void {
    this.stairs.push({ ...stairs, t: this.clock });
  }

  private shine(k: number, much: number, kind: number): void {
    const l = much * this.free[k];
    if (l <= this.light[k]) return;
    this.light[k] = l;
    // What has a colour of its own keeps it and only shines more.
    if (kind && this.keep[k] === 0) this.dye[k] = kind + 0.95 * Math.min(1, 0.15 + l);
  }

  /** How far steps lift a cube now. */
  private lift(x: number, y: number, k: number): number {
    let most = 0;
    for (const s of this.stairs) {
      const step = Math.floor(Math.max(Math.abs(x - s.x), Math.abs(y - s.y)) / s.wide);
      const high = s.steps - step;
      if (high <= 0) continue;
      // The inner ones come first and go last.
      const t = this.clock - s.t - step * s.at;
      if (t < 0 || t > s.stay + (s.steps - 2 * step) * s.at) continue;
      const h = high * s.high;
      if (h > most) most = h;
      if (t < 0.05) this.shine(k, 1, s.kind);
    }
    return most * this.free[k];
  }

  /** True while anything moves or glows. */
  step(dt: number): boolean {
    this.clock += dt;
    const { cols, rows, size, left, up, z, v, light, free } = this;
    const old = this.rings.map((r) => r.r);
    for (const r of this.rings) r.r += r.speed * dt;
    this.stairs = this.stairs.filter((s) => this.clock - s.t < s.stay + s.steps * s.at + 0.1);
    let busy = this.rings.length > 0 || this.stairs.length > 0;
    const dim = Math.exp(-dt * DIM);
    const held = Math.exp(-dt * DIM_HELD);
    const h = dt / 2;
    for (let j = 0, k = 0; j < rows; j++) {
      const y = up + (j + 0.5) * size;
      for (let i = 0; i < cols; i++, k++) {
        const x = left + (i + 0.5) * size;
        for (let q = 0; q < this.rings.length; q++) {
          const r = this.rings[q];
          // Round, with a little of a square in it.
          const [ax, ay] = [Math.abs(x - r.x), Math.abs(y - r.y)];
          const d = 0.6 * Math.hypot(ax, ay) + 0.4 * Math.max(ax, ay);
          if (d < old[q] || d >= r.r || d > r.reach) continue;
          if (r.pose) {
            this.high[k] = r.pose.high[k];
            this.show[k] = r.pose.show[k];
            this.keep[k] = r.pose.dye[k];
            if (this.keep[k] > 0) this.dye[k] = this.keep[k];
          }
          if (this.show[k] < 0) continue;
          const far = 1 - 0.65 * (d / r.reach);
          v[k] += r.kick * far * free[k] * (0.75 + 0.5 * this.rng());
          this.shine(k, r.light * far * (0.7 + 0.3 * this.rng()), r.kind);
        }
        if (this.show[k] < 0) continue;
        const lift = this.stairs.length ? this.lift(x, y, k) : 0;
        let goal = this.high[k] + lift;
        let [spring, drag] = [SPRING, DRAG];
        if (this.hold[k] > 0) {
          this.hold[k] -= dt;
          goal -= this.deep[k];
          [spring, drag] = [PUSH_SPRING, PUSH_DRAG];
          busy = true;
        }
        if (light[k] > 0) {
          light[k] = light[k] < 0.012 ? 0 : light[k] * (this.hold[k] > 0 || lift > 0 ? held : dim);
          if (light[k] === 0) this.dye[k] = this.keep[k];
          else if (this.keep[k] === 0) {
            const kind = Math.floor(this.dye[k]);
            this.dye[k] = kind + Math.min(this.dye[k] - kind, 0.95 * Math.min(1, light[k] * 1.4));
          }
          busy = true;
        } else this.dye[k] = this.keep[k];
        if (z[k] === goal && v[k] === 0) continue;
        for (let n = 0; n < 2; n++) {
          v[k] += (spring * (goal - z[k]) - drag * v[k]) * h;
          z[k] += v[k] * h;
        }
        if (Math.abs(goal - z[k]) < 0.05 && Math.abs(v[k]) < 0.8) {
          z[k] = goal;
          v[k] = 0;
        } else busy = true;
      }
    }
    this.rings = this.rings.filter((r) => r.r < r.reach);
    this.measure();
    return busy;
  }

  /** Writes four numbers for each cube into a picture `wide` numbers wide. */
  write(out: Float32Array, wide: number): void {
    for (let j = 0, k = 0; j < this.rows; j++) {
      for (let i = 0, o = j * wide * 4; i < this.cols; i++, k++, o += 4) {
        out[o] = this.show[k] < 0 ? NOTHING : this.z[k];
        out[o + 1] = this.light[k];
        out[o + 2] = this.dye[k];
        out[o + 3] = this.show[k];
      }
    }
  }
}
