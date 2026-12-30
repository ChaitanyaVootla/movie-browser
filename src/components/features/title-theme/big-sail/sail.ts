/** A square sail on its yard (pure): how it hangs in the wind, the waves that run through it, and how it streams up when it is let go. Css px and seconds. */
import type { Vec3 } from "../kit/mesh/mesh";
import { clamp } from "../kit/geometry";

export const ACROSS = 73;
export const DOWN = 39;
const COUNT = ACROSS * DOWN;
/** The sail stands this far before the sea. */
export const BEFORE = 46;
const H = 1 / 200;

const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export interface Rig {
  k: number;
  /** The yard: its left and right end and the height of its middle. */
  yard: { left: number; right: number; y: number };
  /** The sail: left and right above and below, how long it is. */
  top: readonly [number, number];
  foot: readonly [number, number];
  long: number;
  /** Where the two ropes below are made fast, and what the hat hangs on. */
  cleats: readonly [Vec3, Vec3];
  hat: { x: number; y: number; rope: number; r: number };
  /** The eye: x, y, how far away. */
  eye: Vec3;
}

/** A value that swings back to where it belongs. */
export class Swing {
  v = 0;
  constructor(public x: number, private readonly home: number, private readonly fast: number, private readonly slow: number) {}
  step(dt: number): number {
    this.v += (-(this.x - this.home) * this.fast * this.fast - this.v * this.slow) * dt;
    this.x += this.v * dt;
    return Math.abs(this.x - this.home) + Math.abs(this.v) * 0.2;
  }
  rest() {
    [this.x, this.v] = [this.home, 0];
  }
}

export class Sail {
  /** Place and normal of every knot, three numbers each. */
  readonly at = new Float32Array(COUNT * 3);
  readonly normal = new Float32Array(COUNT * 3);
  /** Where a knot is seen when the sail is at rest: the title is painted on by it. */
  readonly seen = new Float32Array(COUNT * 2);
  private readonly wave = new Float32Array(COUNT);
  private readonly speed = new Float32Array(COUNT);
  private readonly creases = new Float32Array(COUNT);
  /** How full it is (1 = the steady wind), and how far its foot is blown aside, px. */
  readonly full = new Swing(1, 1, 7, 2.4);
  readonly aside = new Swing(0, 0, 6, 2.2);
  /** 0 = made fast below .. 1 = that corner flies: left, right. */
  loose: [number, number] = [0, 0];
  /** 0 = hangs .. 1 = streams straight up from the yard. */
  fly = 0;
  private clock = 0;
  moving = false;

  constructor(readonly rig: Rig) {
    const { k, long } = rig;
    const wide = rig.foot[1] - rig.foot[0];
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
      const [u, v] = [i / (ACROSS - 1), j / (DOWN - 1)];
      // Flutes under the lashings, and folds that the ropes pull out of the lower corners.
      let c = 3.4 * (1 - v) ** 1.8 * Math.cos(u * Math.PI * 2 * 12);
      // Long soft folds from the yard down: it is heavy cloth.
      c += 7 * Math.sin(Math.PI * v) * (Math.sin(u * 15 + 1.2 * v) * 0.6 + Math.sin(u * 27 - 2 * v + 1) * 0.4);
      for (const side of [0, 1]) {
        const [x, y] = [Math.abs(u - side) * wide, (1 - v) * long];
        const r = Math.hypot(x, y) / k;
        c += 8 * Math.exp(-r / 170) * Math.min(1, r / 40) * Math.sin(Math.atan2(y, x) * 11 + side * 2);
      }
      this.creases[j * ACROSS + i] = c * k;
    }
    this.shape();
    const [ex, ey, far] = rig.eye;
    for (let n = 0; n < COUNT; n++) {
      const s = far / (far - this.at[n * 3 + 2]);
      this.seen[n * 2] = ex + (this.at[n * 3] - ex) * s;
      this.seen[n * 2 + 1] = ey + (this.at[n * 3 + 1] - ey) * s;
    }
  }

  /** Lays every column of cloth down from the yard, by the angle it has at each height. */
  private lay() {
    const { rig, at, clock: t, loose, fly } = this;
    const [k, step] = [rig.k, rig.long / (DOWN - 1)];
    for (let i = 0; i < ACROSS; i++) {
      const u = i / (ACROSS - 1);
      const mid = 1 - (2 * u - 1) ** 2;
      const belly = 0.4 + 0.6 * mid ** 0.7;
      const off = [loose[0] * smooth(0.75, 0, u), loose[1] * smooth(0.25, 1, u)];
      const free = Math.max(off[0], off[1]);
      let [y, z] = [rig.yard.y + 5 * k, BEFORE];
      for (let j = 0; j < DOWN; j++) {
        const v = j / (DOWN - 1);
        const n = (j * ACROSS + i) * 3;
        const x0 = rig.top[0] + (rig.top[1] - rig.top[0]) * u;
        const x1 = rig.foot[0] + (rig.foot[1] - rig.foot[0]) * u;
        // The two sides are cut a little hollow.
        const hollow = (0.5 - u) * 2 * 11 * k * Math.sin(Math.PI * v) * (1 - mid);
        at[n] = x0 + (x1 - x0) * v + hollow + this.aside.x * v * v + free * v * v * 26 * k * Math.sin(t * 9 - v * 3);
        at[n + 1] = y;
        at[n + 2] = z;
        const up = 3.0 * smooth(0, 1, fly * 1.7 - (1 - v) * 0.7);
        const loud = Math.min(1, fly * 3) * (0.25 + 0.75 * v);
        const turn = belly * (0.9 - 1.5 * v) * this.full.x * (1 - 0.8 * fly) + up
          + free * (1.15 * v + 0.75 * v * Math.sin(t * 15 - v * 5 + u * 3))
          + loud * (0.42 * Math.sin(t * 17 - v * 8 + u * 2.4) + 0.2 * Math.sin(t * 26 - v * 13 - u * 4));
        y += Math.cos(turn) * step;
        z += Math.sin(turn) * step;
      }
    }
  }

  private normals() {
    const { at, normal } = this;
    for (let j = 0; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
      const [l, r] = [(j * ACROSS + Math.max(0, i - 1)) * 3, (j * ACROSS + Math.min(ACROSS - 1, i + 1)) * 3];
      const [a, b] = [(Math.max(0, j - 1) * ACROSS + i) * 3, (Math.min(DOWN - 1, j + 1) * ACROSS + i) * 3];
      const [ux, uy, uz] = [at[r] - at[l], at[r + 1] - at[l + 1], at[r + 2] - at[l + 2]];
      const [vx, vy, vz] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]];
      const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      const s = 1 / (Math.hypot(x, y, z) || 1);
      const n = (j * ACROSS + i) * 3;
      [normal[n], normal[n + 1], normal[n + 2]] = [x * s, y * s, z * s];
    }
  }

  shape() {
    this.lay();
    this.normals();
    // However hard somebody blows, the cloth is only so long.
    const most = 46 * this.rig.k;
    for (let n = 0; n < COUNT; n++) {
      const h = most * Math.tanh(this.wave[n] / most) + this.creases[n];
      for (let c = 0; c < 3; c++) this.at[n * 3 + c] += this.normal[n * 3 + c] * h;
    }
    this.normals();
  }

  /** Waves run through the cloth; the yard holds them, the free edges throw them back. */
  private once(): number {
    const { wave: w, speed: s, rig } = this;
    const cell = (rig.foot[1] - rig.foot[0]) / (ACROSS - 1);
    // A wave needs the same time from yard to foot on every page.
    const c = Math.min((2.7 * rig.long) / cell, 110) ** 2;
    let most = 0;
    for (let j = 1; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
      const n = j * ACROSS + i;
      const [l, r] = [w[i ? n - 1 : n], w[i < ACROSS - 1 ? n + 1 : n]];
      const [a, b] = [w[n - ACROSS], w[j < DOWN - 1 ? n + ACROSS : n]];
      s[n] += ((l + r + a + b - 4 * w[n]) * c - w[n] * 22 - s[n] * 2.4) * H;
    }
    // The ropes hold the two corners.
    for (const [i, side] of [[0, 0], [ACROSS - 1, 1]]) s[(DOWN - 1) * ACROSS + i] *= this.loose[side] > 0.1 ? 1 : 0.6;
    for (let n = ACROSS; n < COUNT; n++) {
      w[n] += s[n] * H;
      if (Math.abs(w[n]) > 80 * rig.k) [w[n], s[n]] = [Math.sign(w[n]) * 80 * rig.k, 0];
      most = Math.max(most, Math.abs(w[n]) + Math.abs(s[n]) * 0.05);
    }
    return most;
  }

  /** A blow at a place of the sail (shares of it); `wide` and `much` in px and px/s, towards us when more than 0. */
  blow(u: number, v: number, wide: number, much: number) {
    const [w, h] = [this.rig.foot[1] - this.rig.foot[0], this.rig.long];
    for (let j = 1; j < DOWN; j++) for (let i = 0; i < ACROSS; i++) {
      const [x, y] = [(i / (ACROSS - 1) - u) * w, (j / (DOWN - 1) - v) * h];
      const n = j * ACROSS + i;
      this.speed[n] = clamp(this.speed[n] + much * Math.exp(-(x * x + y * y) / (wide * wide)), -1100, 1100);
    }
    this.moving = true;
  }

  step(dt: number): boolean {
    this.clock += dt;
    let most = 0;
    for (let t = Math.min(dt, 0.05); t > 1e-6; t -= H) most = this.once();
    const slow = this.full.step(dt) * 30 + this.aside.step(dt);
    this.full.x = clamp(this.full.x, -0.5, 1.6);
    this.moving = most > 0.25 || slow > 0.3 || this.fly > 0 || this.loose[0] + this.loose[1] > 0;
    if (!this.moving) {
      this.wave.fill(0);
      this.speed.fill(0);
      this.full.rest();
      this.aside.rest();
    }
    this.shape();
    return this.moving;
  }

  /** Which part of the sail is seen there when it is at rest. */
  under(x: number, y: number): [number, number] {
    const { foot, yard, long } = this.rig;
    return [(x - foot[0]) / (foot[1] - foot[0]), (y - yard.y) / (long * 0.96)];
  }

  /** A knot of the edge: place. */
  knot(i: number, j: number): Vec3 {
    const n = (j * ACROSS + i) * 3;
    return [this.at[n], this.at[n + 1], this.at[n + 2]];
  }
}
