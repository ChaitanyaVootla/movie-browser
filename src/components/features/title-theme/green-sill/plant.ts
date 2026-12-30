/** Green sill: the plant itself. Leaves on springs, a pot that turns, and the slow wish of every leaf for the light. Pure. */
import { clamp, type Point } from "../kit/geometry";
import { between, createRng, type Rng } from "../kit/rng";

/** Numbers per leaf for the graphics card (four vec4). */
export const LEAF_FLOATS = 16;
export const GROWN = 29;
/** The one that is still rolled up, and those that only the third click lets grow. */
export const YOUNG = GROWN;
export const LATER = 15;
export const LEAVES = GROWN + 1 + LATER;

interface Leaf {
  /** Way round the stem, height on it, length of stalk and blade, half its width (units). */
  az: number;
  y: number;
  stalk: number;
  blade: number;
  half: number;
  /** Angle from upright at the stem and at the tip. */
  a0: number;
  a1: number;
  /** Springs: bending down, turning sideways. */
  bend: number;
  bendV: number;
  side: number;
  sideV: number;
  /** Turned towards the light by this much. */
  light: number;
  stiff: number;
  grow: number;
  /** 1 rolled up .. 0 open. */
  roll: number;
  wet: number;
  shine: number;
  seed: number;
}

export interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** The leaf it comes down on, -1 for none, and at which height on the screen. */
  leaf: number;
  floor: number;
  age: number;
}

export interface Frame {
  foot: Point;
  k: number;
  height: number;
}

/** From the side, a little from above. Units to css px. */
export function project(f: Frame, x: number, y: number, z: number): Point {
  const p = 1 / (1 - z / 1500);
  return { x: f.foot.x + x * f.k * p, y: f.foot.y + (z * 0.24 - y * 0.975) * f.k * p };
}

const LIGHT_AZ = Math.atan2(-0.64, 0.62);
const smooth = (v: number) => v * v * (3 - 2 * v);

export class Plant {
  readonly leaves: Leaf[] = [];
  drops: Drop[] = [];
  /** The pot's turn and how fast it turns. */
  turn = 0;
  turnV = 0;
  /** 0..1 on the way through a day; 0 and 1 are the evening of the picture. */
  day = 0;
  /** The later leaves: 0 none .. 1 all there. */
  more = 0;
  /** 0..1: dust that the hand has stirred up in the light. */
  dust = 0;
  soil = 0;
  held = false;
  private wind = { v: 0, left: 0, long: 1, phase: 0 };
  private pour = { left: 0, owed: 0, x: 0 };
  private opening = 0;
  private great = -1;
  /** Which way the later leaves go in the room, however the pot stands. */
  private readonly homes: number[] = [];
  private readonly rng: Rng;

  /** `reach`: how far out over the wall the later leaves may go (units). */
  constructor(private readonly f: Frame, seed: number, private readonly reach = 560) {
    this.rng = createRng(seed);
    // The plant is always the same one; only what happens to it differs.
    const r = createRng(11);
    for (let i = 0; i < GROWN; i++) {
      const u = i / (GROWN - 1);
      this.leaves.push(this.leaf(r, 0.35 + i * 2.39996 + between(r, -0.2, 0.2), {
        y: 92 + 118 * u, stalk: 92 - 22 * u + between(r, -10, 12), blade: 134 - 14 * u + between(r, -14, 12), half: 37 - 7 * u + between(r, -4, 4),
        a0: 0.66 - 0.5 * u, a1: 2.2 - 1.05 * u + between(r, -0.25, 0.3), grow: 1, roll: 0,
      }));
    }
    this.leaves.push(this.leaf(r, 2.75, { y: 212, stalk: 66, blade: 128, half: 33, a0: 0.03, a1: 0.24, grow: 0.72, roll: 1 }));
    for (let i = 0; i < LATER; i++) {
      // Most of them end somewhere on the wall behind the title, a few up in the window.
      const wall = i % 5 !== 4;
      const n = Math.floor((i * 4) / 5);
      const out = wall ? this.reach * (0.36 + 0.64 * ((n * 0.618 + 0.2) % 1)) : between(r, 30, 80);
      const up = wall ? 105 + 290 * ((n * 0.382 + 0.35) % 1) : 230 + 40 * r();
      const az = wall ? Math.PI + between(r, -0.35, 0.4) : between(r, -2.2, -0.9);
      const chord = Math.atan2(out, up - 175);
      const long = Math.max(230, Math.hypot(out, up - 175) * 1.05);
      const blade = clamp(long * 0.52, 150, 235);
      const l = this.leaf(r, az, {
        y: 150 + 50 * r(), stalk: long - blade, blade, half: blade * between(r, 0.26, 0.32), a0: chord - (wall ? 0.4 : 0.3), a1: chord + 0.62, grow: 0, roll: 0,
      });
      this.homes.push(az);
      this.leaves.push(l);
    }
    for (const l of this.leaves) l.light = this.wish(l);
  }

  private leaf(r: Rng, az: number, o: Pick<Leaf, "y" | "stalk" | "blade" | "half" | "a0" | "a1" | "grow" | "roll">): Leaf {
    return { az, ...o, bend: 0, bendV: 0, side: 0, sideV: 0, light: 0, stiff: between(r, 38, 62), wet: 0, shine: 0, seed: r() };
  }

  /** How far a leaf turns round the stem to see more of the light. */
  private wish(l: Leaf): number {
    return 0.42 * Math.sin(LIGHT_AZ - l.az - this.turn);
  }

  /** The middle of a leaf's blade on the screen. */
  middle(l: Leaf): Point {
    const long = (l.stalk + l.blade) * l.grow;
    const far = (l.stalk + l.blade * 0.55) / (l.stalk + l.blade);
    const az = l.az + this.turn + l.light + l.side;
    let [out, up] = [0, 0];
    for (let i = 0; i < 6; i++) {
      const s = (far * (i + 0.5)) / 6;
      const a = l.a0 + (l.a1 - l.a0) * s ** 1.6 + l.bend * s * 1.2;
      out += (Math.sin(a) * long * far) / 6;
      up += (Math.cos(a) * long * far) / 6;
    }
    return project(this.f, Math.cos(az) * out, l.y + up, Math.sin(az) * out);
  }

  /** The hand went from a to b: the pot turns with it, the leaves it meets bend away and are wiped. */
  stroke(a: Point, b: Point, speed: number): void {
    if (this.great >= 0) return;
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const by = (dx / this.f.k) * 0.0072;
    this.turn += by;
    this.turnV = clamp(this.turnV * 0.7 + by * 18, -5, 5);
    this.held = true;
    this.dust = 1;
    for (const l of this.leaves) {
      if (l.grow < 0.05) continue;
      const m = this.middle(l);
      const d = Math.hypot(m.x - b.x, m.y - b.y) / this.f.k;
      const near = Math.exp(-((d / 62) ** 2));
      const far = 0.1 * Math.exp(-d / 500);
      const push = (near + far) * Math.min(1, 0.35 + speed / 1400);
      const facing = Math.cos(l.az + this.turn + l.light);
      l.bendV += ((dx * facing * 0.08 + dy * 0.09) / this.f.k) * push * 1.6;
      l.sideV += ((dx * -Math.sin(l.az + this.turn)) / this.f.k) * push * 0.085;
      if (near > 0.3) l.shine = Math.min(1, l.shine + near * 0.35);
    }
  }

  /** A pointer that only comes near. True when a leaf felt it. */
  brush(x: number, y: number, vx: number, vy: number): boolean {
    let felt = false;
    for (const l of this.leaves) {
      if (l.grow < 0.05) continue;
      const m = this.middle(l);
      const near = Math.exp(-(((m.x - x) ** 2 + (m.y - y) ** 2) / (44 * this.f.k) ** 2));
      if (near < 0.08) continue;
      felt = true;
      l.bendV += clamp((vx * Math.cos(l.az + this.turn + l.light) + vy) * 0.0011, -1.2, 1.2) * near;
      l.sideV += clamp(vx * -Math.sin(l.az + this.turn) * 0.0008, -0.8, 0.8) * near;
    }
    return felt;
  }

  breath(strength: number, long: number, toLeft = true): void {
    this.wind = { v: strength * (toLeft ? -1 : 1), left: long, long, phase: this.rng() * 6 };
    this.dust = Math.max(this.dust, 0.8);
  }

  /** Water from above; it always goes on the plant, a little to where the click was. */
  water(x: number): void {
    this.pour = { left: 1.15, owed: 0, x: clamp((x - this.f.foot.x) / this.f.k, -70, 70) * 0.5 };
    this.breath(0.5, 1.2, x > this.f.foot.x);
  }

  /** The rolled leaf opens. */
  open(): void {
    const l = this.leaves[YOUNG];
    if (l.roll < 0.5) {
      // It is open already: a new one comes in its place, and this one has grown up.
      Object.assign(l, { az: l.az + 2.4, grow: 0.5, roll: 1, bend: 0 });
    }
    this.opening = 1;
    this.breath(0.35, 1);
  }

  /** A whole day in a few seconds, in which it grows as if it stood in the earth. */
  wholeDay(): void {
    if (this.great < 0) this.great = 0;
  }
  get busy(): boolean {
    return this.great >= 0;
  }

  /** True while anything moves. */
  step(dt: number): boolean {
    let moves = false;
    const w = this.wind;
    if (w.left > 0) {
      w.left -= dt;
      moves = true;
    }
    if (this.great >= 0) {
      moves = true;
      this.great += dt;
      const t = this.great;
      this.day = smooth(clamp(t / 4.4, 0, 1));
      this.more = t < 5.2 ? clamp((t - 0.35) / 3.1, 0, 1) : 1 - clamp((t - 5.2) / 1.7, 0, 1);
      this.turnV = 1.45 * Math.sin(Math.PI * clamp(t / 4.4, 0, 1));
      this.dust = 1;
      if (t > 7) {
        this.great = -1;
        this.day = this.more = 0;
      }
    }
    if (this.pour.left > 0) {
      moves = true;
      this.pour.left -= dt;
      this.pour.owed += dt * 105;
      this.soil = Math.min(1, this.soil + dt * 0.8);
      while (this.pour.owed > 1) {
        this.pour.owed--;
        this.fall();
      }
    }
    if (this.opening > 0) {
      moves = true;
      this.opening = Math.max(0, this.opening - dt / 1.9);
      const v = smooth(1 - this.opening);
      const l = this.leaves[YOUNG];
      l.roll = Math.min(l.roll, 1 - v);
      l.grow = Math.max(l.grow, 0.72 + 0.3 * v);
      l.a1 = 0.24 + 0.95 * v;
      l.a0 = 0.03 + 0.2 * v;
      if (this.opening === 0) l.bendV += 0.5;
    }
    const before = this.turnV;
    if (!this.held || this.great >= 0) {
      this.turn += this.turnV * dt;
      if (this.great < 0) this.turnV *= Math.exp(-dt * 2.6);
    }
    if (Math.abs(this.turnV) > 0.004) moves = true;
    const jerk = this.turnV - before;
    const blow = w.left > 0 ? w.v * Math.sin(Math.PI * (w.left / w.long)) : 0;
    const steps = Math.max(1, Math.ceil(dt / 0.009));
    const h = dt / steps;
    for (const l of this.leaves) {
      if (l.grow < 0.02 && this.more <= 0) continue;
      const az = l.az + this.turn + l.light + l.side;
      const gust = blow * (0.75 + 0.6 * Math.sin((w.long - w.left) * 4.3 + l.seed * 5 + w.phase));
      l.sideV -= jerk * 0.6;
      for (let i = 0; i < steps; i++) {
        l.bendV += (-l.stiff * l.bend - 2.1 * l.bendV + gust * Math.cos(az) * 5) * h;
        l.sideV += (-l.stiff * 0.8 * l.side - 2.0 * l.sideV - gust * Math.sin(az) * 3.4) * h;
        l.bend = clamp(l.bend + l.bendV * h, -0.75, 0.75);
        l.side = clamp(l.side + l.sideV * h, -0.7, 0.7);
      }
      const to = this.wish(l) - l.light;
      l.light += to * (1 - Math.exp(-dt * (this.great >= 0 ? 3 : 0.95)));
      l.wet = Math.max(0, l.wet - dt / 9);
      l.shine = Math.max(0, l.shine - dt / 7);
      if (Math.abs(to) > 0.006 || Math.abs(l.bendV) + Math.abs(l.sideV) > 0.012 || l.wet > 0 || l.shine > 0) moves = true;
    }
    this.leaves.slice(YOUNG + 1).forEach((l, i) => {
      l.grow = smooth(clamp(this.more * 1.9 - (i / LATER) * 0.9, 0, 1));
      l.roll = 0.75 * (1 - l.grow);
      l.az = this.homes[i] - this.turn - l.light;
    });
    this.dust = Math.max(0, this.dust - dt / 3.4);
    this.soil = Math.max(0, this.soil - dt / 11);
    for (const d of this.drops) {
      d.age += dt;
      d.vy += 1500 * this.f.k * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (d.y < d.floor || d.vy < 0) continue;
      const l = this.leaves[d.leaf];
      if (l) {
        l.bendV += 0.62 + 0.4 * this.rng();
        l.wet = Math.min(1, l.wet + 0.3);
      }
      if (d.r > 1.5 * this.f.k && l) {
        for (let i = 0; i < 2; i++) {
          this.drops.push({ x: d.x, y: d.y - 1, vx: between(this.rng, -70, 70) * this.f.k, vy: between(this.rng, -170, -60) * this.f.k, r: d.r * between(this.rng, 0.3, 0.55), leaf: -1, floor: this.f.foot.y + 8 * this.f.k * this.rng(), age: 0 });
        }
      }
      d.age = 99;
    }
    this.drops = this.drops.filter((d) => d.age < 3);
    return moves || this.dust > 0 || this.drops.length > 0;
  }

  private fall(): void {
    const { rng, f } = this;
    const i = Math.floor(rng() * (GROWN + 1));
    const m = this.middle(this.leaves[i]);
    const x = m.x + between(rng, -14, 14) * f.k + this.pour.x * 0.3;
    this.drops.push({ x, y: -12 - rng() * 30, vx: 0, vy: 330 * f.k, r: between(rng, 1.4, 3.3) * f.k, leaf: i, floor: m.y, age: 0 });
  }

  write(out: Float32Array): void {
    this.leaves.forEach((l, i) => {
      out.set([
        l.az + this.turn + l.light + l.side, l.y, l.stalk, l.blade,
        l.half, l.a0, l.a1, l.bend,
        l.grow, l.roll, l.wet, l.shine,
        l.seed, i > YOUNG ? 1 : 0, i === YOUNG ? 1 : i / GROWN, 0,
      ], i * LEAF_FLOATS);
    });
  }
}
