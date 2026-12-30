/**
 * Pure: the columns and how they move. Each weighs tons and stands between others: pressed, it first only
 * creeps, then slides, and stops dead on what lies under it; its neighbours are dragged along a little. Coming
 * up again is slower and goes by jerks. Nothing here is a spring.
 */
import { clamp, smoothstep } from "../kit";
import { MOST_SIDES, type Cell } from "./cells";
import { ABYSS, carries, restAt, roomOver, type Shore } from "./layout";
import { hash } from "./noise";

/** How hard something moves a column: `push` down (u/s2) once the first `ramp` seconds are over, at most `down` u/s; `lift` and `up` the same for rising; `brake` before it arrives above. */
export interface Force {
  push: number;
  ramp: number;
  down: number;
  lift: number;
  up: number;
  brake: number;
}
export const SETTLE = 0;
export const FOOT = 1;
export const HAND = 2;
export const STRIKE = 3;
export const SINK = 4;
export const SURGE = 5;
export const SQUEEZE = 6;
export const LOWER = 7;
export const SWELL = 8;
export const FORCES: readonly Force[] = [
  { push: 150, ramp: 0.3, down: 46, lift: 130, up: 58, brake: 90 },
  { push: 260, ramp: 0.26, down: 90, lift: 90, up: 26, brake: 50 },
  { push: 2100, ramp: 0.14, down: 480, lift: 130, up: 52, brake: 80 },
  { push: 2900, ramp: 0.19, down: 760, lift: 130, up: 56, brake: 80 },
  { push: 1250, ramp: 0.62, down: 940, lift: 130, up: 60, brake: 80 },
  { push: 400, ramp: 0.2, down: 200, lift: 820, up: 640, brake: 560 },
  { push: 240, ramp: 0.2, down: 60, lift: 700, up: 210, brake: 420 },
  { push: 260, ramp: 0.45, down: 105, lift: 130, up: 60, brake: 90 },
  { push: 150, ramp: 0.3, down: 46, lift: 150, up: 60, brake: 130 },
];
/** Share of a sinking neighbour that a column goes along with. */
const FRICTION = 0.17;
const STEPS = 3;
/** So many different ways to stick. */
const GRINDS = 13;
/** Towards the storm: it stands low, right and behind. */
export const STORM = { x: 0.84, z: -0.54, rise: 0.42 } as const;
const SHADES = 6;

export interface Thud {
  i: number;
  speed: number;
}

export class Field {
  readonly n: number;
  readonly cells: readonly Cell[];
  /** Standing height, and how far away from it now. */
  readonly rest: Float32Array;
  readonly y: Float32Array;
  readonly v: Float32Array;
  /** How freely it goes down and how far it may rise: those under the letters hardly do. */
  readonly give: Float32Array;
  readonly most: Float32Array;
  /** Light of the storm that reaches its top, 0..1. */
  readonly lit: Float32Array;
  /** Water that stirs on it, 0..1. */
  readonly slosh: Float32Array;
  /** Water running down its sides: how much, how far the head and the tail have come. */
  readonly flow: Float32Array;
  readonly head: Float32Array;
  readonly tail: Float32Array;
  private readonly lasts: Float32Array;
  readonly beside: Int16Array;
  private readonly shades: Int16Array;
  private readonly order: Float32Array;
  private readonly force: Uint8Array;
  private readonly stepT: Float64Array;
  private readonly stepG: Float32Array;
  private readonly stepF: Uint8Array;
  private readonly press: Float32Array;
  private readonly pressEnd: Float64Array;
  private readonly pressF: Uint8Array;
  private readonly since: Float32Array;
  /** How far the lowest column beside it has gone down. */
  private readonly low: Float32Array;
  private readonly grinds = new Float32Array(GRINDS);
  readonly thuds: Thud[] = [];
  now = 0;
  /** Fastest column in the last step (u/s), and whether water runs or stirs. */
  speed = 0;
  wet = false;
  moving = false;
  private lastPlan = 0;
  private dim = true;
  private turn = 0;

  constructor(shore: Shore, cells: readonly Cell[]) {
    const n = cells.length;
    this.n = n;
    this.cells = cells;
    const floats = () => new Float32Array(n);
    [this.rest, this.y, this.v, this.give, this.most, this.lit, this.slosh, this.flow, this.head, this.tail, this.lasts, this.order, this.press, this.since, this.low] = Array.from({ length: 15 }, floats);
    this.force = new Uint8Array(n);
    this.pressF = new Uint8Array(n);
    this.pressEnd = new Float64Array(n);
    this.stepT = new Float64Array(n * STEPS).fill(Infinity);
    this.stepG = new Float32Array(n * STEPS);
    this.stepF = new Uint8Array(n * STEPS);
    this.beside = new Int16Array(n * MOST_SIDES).fill(-1);
    this.shades = new Int16Array(n * SHADES).fill(-1);
    const l0 = shore.logo.left - shore.cam.cx - shore.size;
    const l1 = l0 + shore.logo.width + shore.size * 2;
    const bins = new Map<number, number[]>();
    const bin = (x: number, z: number) => Math.floor(x / 60) * 4096 + Math.floor(z / 60);
    cells.forEach((c, i) => {
      this.rest[i] = restAt(shore, c.x, c.z, hash(i, 1, 5), hash(i, 2, 5));
      const under = carries(shore, c.x, c.z);
      this.give[i] = under ? 0.055 : 1;
      // Those before the letters never come up in front of them.
      const free = c.z > 0 && c.x > l0 && c.x < l1 ? Math.max(0, -this.rest[i] - 5) : 1e4;
      this.most[i] = under ? 4 : Math.min(free, roomOver(shore, c.x, c.z, this.rest[i]));
      c.beside.forEach((j, k) => (this.beside[i * MOST_SIDES + k] = j));
      const b = bin(c.x, c.z);
      const had = bins.get(b);
      if (had) had.push(i);
      else bins.set(b, [i]);
    });
    const nearest = (x: number, z: number) => {
      let best = -1;
      let least = 50 * 50;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (const j of bins.get(bin(x + a * 60, z + b * 60)) ?? []) {
            const d = (cells[j].x - x) ** 2 + (cells[j].z - z) ** 2;
            if (d < least) [best, least] = [j, d];
          }
      return best;
    };
    cells.forEach((c, i) => {
      for (let s = 0; s < SHADES; s++) this.shades[i * SHADES + s] = nearest(c.x + STORM.x * shore.size * (s + 1), c.z + STORM.z * shore.size * (s + 1));
    });
    this.reach = shore.size;
    this.shine();
  }
  private readonly reach: number;

  top(i: number): number {
    return this.rest[i] + this.y[i];
  }

  /** What a column does next: up to three times (s from now), heights (away from rest) and forces. Replaces what it had. */
  plan(i: number, steps: readonly (readonly [at: number, goal: number, force: number])[]): void {
    for (let s = 0; s < STEPS; s++) {
      const o = i * STEPS + s;
      const step = steps[s];
      this.stepT[o] = step ? this.now + step[0] : Infinity;
      if (!step) continue;
      this.stepG[o] = step[1];
      this.stepF[o] = step[2];
      this.lastPlan = Math.max(this.lastPlan, this.stepT[o]);
    }
  }
  /** A load rests on it: held down by `depth` for `hold` seconds, or until a deeper one comes. */
  load(i: number, depth: number, hold: number, force: number): void {
    if (depth < 0.6) return;
    if (depth >= -this.press[i] - 0.01 || this.now > this.pressEnd[i]) {
      this.press[i] = -depth;
      this.pressF[i] = force;
      this.pressEnd[i] = this.now + hold;
    }
  }
  /** Water runs over its rim and down its sides for `lasts` seconds. */
  run(i: number, much: number, lasts: number): void {
    if (this.flow[i] > 0.05 && this.head[i] < 60) {
      this.flow[i] = Math.max(this.flow[i], much);
      return;
    }
    this.flow[i] = much;
    this.head[i] = 0;
    this.tail[i] = 0;
    this.lasts[i] = lasts;
  }
  /** Anything still to come or to end. */
  get busy(): boolean {
    return this.moving || this.wet || this.now < this.lastPlan + 0.05;
  }

  step(dt: number): void {
    const { n, y, v, order, press, since, low, slosh, flow, stepT, beside, give, most, pressF, force, grinds } = this;
    this.now += dt;
    this.thuds.length = 0;
    const now = this.now;
    let top = 0;
    let moving = false;
    let wet = false;
    low.fill(0);
    // Coming up it grinds: now it holds, now it gives.
    for (let k = 0; k < GRINDS; k++) grinds[k] = 0.45 + 0.55 * smoothstep(-0.35, 0.5, Math.sin(now * 13 + k * 2.4) + 0.6 * Math.sin(now * 31 + k * 5.1));
    const calm = Math.exp(-dt * 1.7);
    for (let i = 0; i < n; i++) {
      if (y[i] >= 0) continue;
      for (let k = i * MOST_SIDES, e = k + MOST_SIDES; k < e; k++) {
        const j = beside[k];
        if (j >= 0 && y[i] < low[j]) low[j] = y[i];
      }
    }
    for (let i = 0; i < n; i++) {
      const o = i * STEPS;
      // Most of them only stand there.
      if (!y[i] && !v[i] && !low[i] && !order[i] && !press[i] && !slosh[i] && !flow[i] && now < stepT[o]) continue;
      while (now >= stepT[o]) {
        order[i] = this.stepG[o];
        force[i] = this.stepF[o];
        for (let s = 0; s < STEPS - 1; s++) {
          stepT[o + s] = stepT[o + s + 1];
          this.stepG[o + s] = this.stepG[o + s + 1];
          this.stepF[o + s] = this.stepF[o + s + 1];
        }
        stepT[o + STEPS - 1] = Infinity;
      }
      if (press[i] < 0 && now > this.pressEnd[i]) press[i] = 0;
      if (flow[i] > 0) this.pour(i, dt);
      const down = Math.min(order[i], 0) + press[i] + Math.max(low[i], -170) * FRICTION;
      const goal = Math.max(give[i] < 0.5 ? -6 : -ABYSS, down * give[i] + Math.min(Math.max(order[i], 0), most[i]));
      const d = goal - y[i];
      const f = FORCES[press[i] < -0.5 ? pressF[i] : force[i]];
      if (Math.abs(d) < 0.12 && Math.abs(v[i]) < 6) {
        y[i] = goal;
        v[i] = since[i] = 0;
      } else {
        moving = true;
        if (d < 0) {
          if (v[i] > 0) v[i] = Math.max(0, v[i] - 1800 * dt);
          else {
            since[i] += dt;
            const ramp = Math.min(1, since[i] / f.ramp);
            // It creeps, breaks loose, slides.
            v[i] = Math.max(-f.down, Math.min(-5, v[i] - f.push * ramp * ramp * ramp * dt));
          }
          y[i] += v[i] * dt;
          if (y[i] <= goal) {
            const hit = -v[i];
            if (hit > 70) this.thuds.push({ i, speed: hit });
            slosh[i] = Math.min(1, Math.max(slosh[i], hit / 260));
            y[i] = goal;
            v[i] = since[i] = 0;
          }
        } else {
          since[i] = 0;
          if (v[i] < 0) v[i] = Math.min(0, v[i] + 5200 * dt);
          else {
            const grind = f.up > 100 ? 1 : grinds[i % GRINDS];
            const want = Math.max(4, Math.min(f.up, Math.sqrt(2 * f.brake * d)) * grind);
            v[i] += clamp(want - v[i], -2600 * dt, f.lift * dt);
          }
          y[i] = v[i] > 0 ? Math.min(goal, y[i] + v[i] * dt) : y[i] + v[i] * dt;
          if (y[i] >= goal) {
            slosh[i] = Math.max(slosh[i], Math.min(0.8, v[i] / 160));
            v[i] = 0;
          }
        }
        const s = Math.abs(v[i]);
        if (s > top) top = s;
        if (s > 20) slosh[i] = Math.max(slosh[i], Math.min(0.55, s / 300));
      }
      if (slosh[i] > 0) {
        slosh[i] *= calm;
        if (slosh[i] < 0.03) slosh[i] = 0;
        else wet = true;
      }
      if (flow[i] > 0) wet = true;
    }
    this.speed = top;
    this.moving = moving;
    this.wet = wet;
    this.dim ||= moving;
  }

  private pour(i: number, dt: number): void {
    const { head, tail } = this;
    this.lasts[i] -= dt;
    head[i] += (70 + Math.min(330, head[i] * 2.4)) * dt;
    if (this.lasts[i] < 0) tail[i] += (30 + Math.min(330, tail[i] * 2.2)) * dt;
    if (tail[i] > 420) this.flow[i] = 0;
  }

  /** Which tops the low storm light still reaches over the columns before them. While they move, every other picture. */
  shine(): void {
    if (!this.dim || (this.moving && this.turn++ % 2)) return;
    this.dim = false;
    for (let i = 0; i < this.n; i++) {
      const own = this.rest[i] + this.y[i];
      let dark = 0;
      for (let s = 0; s < SHADES; s++) {
        const j = this.shades[i * SHADES + s];
        if (j < 0 || j === i) continue;
        const over = this.rest[j] + this.y[j] - own - STORM.rise * this.reach * (s + 0.45);
        if (over > dark) dark = over;
      }
      this.lit[i] = 1 - Math.min(1, dark / 34) * 0.86;
    }
  }
}
