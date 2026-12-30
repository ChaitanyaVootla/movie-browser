/** The payphone: how it is built, and how receiver, cord and coins move (pure). Metres. */
import type { Rng } from "../kit";
import { bone, join, moved, Solid, type Three } from "./solid";

/** What a face is made of (look() in looks.glsl.ts). Keys are KEY + n / 100, n 1..12; the cards CARD + .2 / .3. */
export const [ENAMEL, STEEL, KEY, PAINT, LAMP, CARD, PLASTIC, CORD, COIN, POST, HOLE] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
/** Turned a little to the title, so that one sees how deep it is. */
export const TURNED = -0.5;
export const HOOK: Three = [-0.128, 1.275, 0.243];
const LONG = 0.3;
/** Where the cord leaves the phone, the slot, the cup. */
export const ROOT: Three = [-0.128, 0.905, 0.13];
export const SLOT: Three = [0.112, 1.503, 0.235];
export const CUP: Three = [0.085, 0.975, 0.225];
export const keyAt = (n: number): Three => [0.045 + ((n % 3) - 1) * 0.066, 1.436 - Math.floor(n / 3) * 0.058, 0.216];
export const KEY_HALF = 0.026;

/** Boxes that keep light from each other: middle, half size. */
export const SHADES: readonly (readonly [Three, Three])[] = [
  [[0, 1.27, 0], [0.31, 0.43, 0.02]], [[-0.312, 1.27, 0.14], [0.014, 0.43, 0.16]], [[0.312, 1.27, 0.14], [0.014, 0.43, 0.16]],
  [[0, 1.745, 0.155], [0.345, 0.075, 0.195]], [[0, 1.225, 0.105], [0.195, 0.325, 0.09]], [[0.045, 1.35, 0.2], [0.135, 0.18, 0.006]],
  [[0, 0.99, 0.2], [0.172, 0.068, 0.006]], [[-0.128, 1.275, 0.245], [0.022, 0.12, 0.014]], [[-0.128, 1.39, 0.23], [0.034, 0.034, 0.03]],
  [[-0.128, 1.16, 0.23], [0.034, 0.034, 0.03]], [[0, 0.46, -0.02], [0.045, 0.46, 0.045]], [[0, 0.012, -0.02], [0.15, 0.012, 0.15]],
  [[0.112, 1.503, 0.215], [0.05, 0.02, 0.016]], [[0.045, 1.125, 0.2], [0.13, 0.036, 0.004]],
];

export function buildPhone(): Solid {
  const s = new Solid();
  // Post on its plate, four bolts.
  s.box([0, 0.012, -0.02], [0.15, 0.012, 0.15], 0.004, POST);
  s.box([0, 0.47, -0.02], [0.045, 0.46, 0.045], 0.01, POST);
  s.box([0, 0.875, -0.01], [0.13, 0.04, 0.06], 0.012, POST);
  for (const x of [-0.115, 0.115]) for (const z of [-0.135, 0.095]) s.lathe([x, 0.024, z], 1, [[0.019, 0], [0.019, 0.012], [0.016, 0.016], [0, 0.017]], STEEL, 0, 6);
  // The hood: back, two sides with a bright rim, the lamp box on top.
  s.box([0, 1.27, 0], [0.31, 0.43, 0.02], 0.008, PAINT);
  for (const x of [-0.312, 0.312]) {
    s.box([x, 1.27, 0.14], [0.012, 0.43, 0.16], 0.006, PAINT);
    s.box([x, 1.27, 0.302], [0.017, 0.434, 0.008], 0.005, STEEL);
  }
  s.box([0, 1.745, 0.155], [0.345, 0.078, 0.195], 0.026, PAINT);
  s.box([0, 1.745, 0.348], [0.318, 0.056, 0.008], 0.006, LAMP);
  s.box([0, 1.664, 0.155], [0.349, 0.007, 0.199], 0.004, STEEL);
  // The phone.
  s.box([0, 1.225, 0.105], [0.195, 0.325, 0.09], 0.028, ENAMEL);
  s.box([0.045, 1.35, 0.196], [0.135, 0.18, 0.01], 0.007, STEEL);
  s.box([0, 0.99, 0.196], [0.172, 0.068, 0.01], 0.007, STEEL);
  for (let n = 0; n < 12; n++) {
    const [x, y, z] = keyAt(n);
    s.box([x, y, z], [KEY_HALF, 0.0235, 0.012], 0.006, KEY + (n + 1) / 100);
  }
  s.box([SLOT[0], SLOT[1], 0.212], [0.05, 0.019, 0.016], 0.006, STEEL);
  s.box([SLOT[0], SLOT[1], 0.2265], [0.034, 0.0045, 0.004], 0.001, HOLE);
  s.lathe([-0.03, 1.503, 0.206], 2, [[0.017, 0], [0.017, 0.016], [0.013, 0.021], [0, 0.021]], STEEL, 0, 18);
  s.box([0.045, 1.125, 0.197], [0.13, 0.036, 0.005], 0.002, CARD + 0.2);
  s.box([-0.128, 1.275, 0.196], [0.026, 0.05, 0.003], 0.001, CARD + 0.3);
  // Lock and the cup with its flap.
  s.lathe([-0.1, 0.99, 0.204], 2, [[0.03, 0], [0.03, 0.008], [0.023, 0.013], [0.012, 0.013], [0.011, 0.006], [0, 0.006]], STEEL, 0, 22);
  s.box([CUP[0], 0.985, 0.205], [0.047, 0.043, 0.006], 0.004, STEEL);
  s.box([CUP[0], 0.985, 0.2095], [0.037, 0.033, 0.0035], 0.003, HOLE);
  s.box([CUP[0], 0.999, 0.2145], [0.034, 0.018, 0.003], 0.002, STEEL);
  // The hook: a fork over the ear piece, a rest under the mouth piece.
  s.box([-0.128, 1.435, 0.215], [0.042, 0.009, 0.025], 0.005, STEEL);
  for (const x of [-0.165, -0.091]) s.box([x, 1.405, 0.225], [0.0055, 0.036, 0.018], 0.004, STEEL);
  s.box([-0.128, 1.112, 0.212], [0.03, 0.007, 0.022], 0.004, STEEL);
  s.lathe([ROOT[0], ROOT[1] - 0.02, ROOT[2]], 1, [[0, 0], [0.014, 0], [0.014, 0.03]], STEEL, 0, 12);
  receiver(s, 1);
  return s;
}

/** Its long axis is y, the ear piece on top, the cups look to -z. */
function receiver(s: Solid, b: number): void {
  s.skin((u, v) => {
    const y = (v - 0.5) * (LONG - 0.012);
    const e = Math.abs(v - 0.5) * 2;
    const end = Math.sqrt(Math.max(0, 1 - Math.max(0, (e - 0.86) / 0.14) ** 2));
    const [w, d] = [(0.0205 + 0.0125 * e ** 5) * end, (0.0165 + 0.004 * e ** 4) * end];
    const [c, n] = [Math.cos(u * Math.PI * 2), Math.sin(u * Math.PI * 2)];
    const sq = (x: number) => Math.sign(x) * Math.abs(x) ** 0.72;
    return [sq(c) * w, y, 0.022 * (1 - e * e) + sq(n) * d];
  }, 22, 26, [0.07, LONG / 2], PLASTIC, b);
  for (const y of [-1, 1]) s.lathe([0, y * 0.113, 0.004], 2, [[0.027, 0], [0.0345, -0.012], [0.0345, -0.03], [0.031, -0.036], [0, -0.037]], PLASTIC, b, 22);
  s.lathe([0, -LONG / 2 - 0.012, 0], 1, [[0.007, 0], [0.011, 0.016], [0.011, 0.03]], STEEL, b, 10);
}

const POINTS = 15;
const CORD_LONG = 0.5;
const STEP = 1 / 240;

/** Cord and receiver: a chain of points with a heavy bar at its end. In the phone's own space. */
export class Line {
  readonly p: number[][] = [];
  private readonly old: number[][] = [];
  /** On its hook, or how far back to it (0..1), or loose. */
  hooked = true;
  twist = 0;
  private twisting = 0;
  /** Where a hand holds it. */
  held: Three | null = null;
  private left = 0;
  /** Steps since it was hung up: the short cord then comes to rest. */
  private quiet = 0;

  constructor() {
    for (let i = 0; i <= POINTS + 1; i++) {
      const k = Math.min(1, i / POINTS);
      this.p.push([ROOT[0] - 0.09 * Math.sin(k * Math.PI), ROOT[1] - 0.2 * Math.sin(k * Math.PI) + (HOOK[1] - 0.16 - ROOT[1]) * k, ROOT[2] + (HOOK[2] - ROOT[2]) * k]);
    }
    this.onHook();
    this.old = this.p.map((q) => [...q]);
    for (let i = 0; i < 500; i++) this.tick();
  }
  private get tail(): number[] {
    return this.p[POINTS];
  }
  private get head(): number[] {
    return this.p[POINTS + 1];
  }
  private onHook(): void {
    this.p[POINTS] = [HOOK[0], HOOK[1] - LONG / 2 - 0.01, HOOK[2]];
    this.p[POINTS + 1] = [HOOK[0], HOOK[1] + LONG / 2, HOOK[2]];
  }
  /** It jumps off the hook. */
  drop(side: number): void {
    if (!this.hooked) return;
    this.hooked = false;
    this.twisting = side * 9;
    this.push(side * 0.9, 0.7, 0.5);
  }
  /** Metres a second, at the receiver. */
  push(x: number, y: number, z: number): void {
    for (const i of [POINTS, POINTS + 1]) [x, y, z].forEach((v, k) => (this.old[i][k] -= v * STEP * (i === POINTS ? 0.7 : 1)));
    this.twisting += x * 2.4;
  }
  hang(): void {
    this.hooked = true;
    this.held = null;
    this.twist = this.twisting = 0;
    this.onHook();
    for (const i of [POINTS, POINTS + 1]) this.old[i] = [...this.p[i]];
  }
  private tick(): void {
    const last = this.p.length - 1;
    this.quiet = this.hooked ? this.quiet + 1 : 0;
    if (this.quiet > 420) return;
    const calm = this.hooked ? Math.max(0, 0.985 - this.quiet * 0.003) : 0.996;
    for (let i = 1; i <= last; i++) {
      if (this.hooked && i >= POINTS) continue;
      const [p, o] = [this.p[i], this.old[i]];
      for (let k = 0; k < 3; k++) {
        const v = (p[k] - o[k]) * (i >= POINTS ? 0.9992 : calm);
        o[k] = p[k];
        p[k] += v - (k === 1 ? 9.8 * STEP * STEP : 0);
      }
    }
    if (this.held) for (let k = 0; k < 3; k++) this.p[last][k] += (this.held[k] - this.p[last][k]) * 0.16;
    const link = CORD_LONG / POINTS;
    for (let round = 0; round < 14; round++) for (let i = 0; i < last; i++) {
      const [a, b] = [this.p[i], this.p[i + 1]];
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const l = Math.hypot(d[0], d[1], d[2]) || 1e-6;
      const off = (l - (i < POINTS ? link : LONG)) / l;
      // The receiver is heavy, the cord light, both ends of a hung cord are fast.
      const fast = [i === 0 || (this.hooked && i >= POINTS), this.hooked && i + 1 >= POINTS];
      const [wa, wb] = [fast[0] ? 0 : i >= POINTS ? 0.12 : 1, fast[1] ? 0 : i + 1 >= POINTS ? 0.12 : 1];
      const w = wa + wb;
      if (w) for (let k = 0; k < 3; k++) {
        a[k] += (d[k] * off * wa) / w;
        b[k] -= (d[k] * off * wb) / w;
      }
    }
    // Before the phone, not in it; and stiff steel does not kink.
    for (let i = 1; i <= last; i++) {
      const [p, o] = [this.p[i], this.old[i]];
      const wall = i >= POINTS ? 0.255 : 0.1 + 0.12 * Math.min(1, i / 5);
      if (p[2] < wall) {
        p[2] = wall;
        o[2] = Math.max(o[2], wall - 0.0006);
      }
      if (p[2] > 0.46) p[2] = 0.46;
      if (i > 1 && i < POINTS - 1) for (let k = 0; k < 3; k++) p[k] += ((this.p[i - 1][k] + this.p[i + 1][k]) / 2 - p[k]) * 0.12;
    }
  }
  /** True while it moves. */
  step(dt: number): boolean {
    const before = this.p.map((q) => [...q]);
    for (this.left += dt; this.left >= STEP; this.left -= STEP) this.tick();
    const most = Math.max(...this.p.map((q, i) => Math.hypot(q[0] - before[i][0], q[1] - before[i][1], q[2] - before[i][2]))) / Math.max(dt, STEP);
    if (!this.hooked) {
      this.twisting += (-this.twist * 3 - this.twisting * 0.8) * dt;
      this.twist += this.twisting * dt;
    }
    return most > 0.012 || Math.abs(this.twisting) > 0.05;
  }
  /** The receiver, `root` = where the phone is. `lift` raises it off its hook. */
  bone(root: readonly number[], lift = 0): number[] {
    const [t, h] = [this.tail, this.head];
    const d = [h[0] - t[0], h[1] - t[1], h[2] - t[2]];
    const turn = Math.atan2(-d[0], d[1]);
    const lean = Math.asin(Math.max(-1, Math.min(1, d[2] / LONG)));
    const at: Three = [(t[0] + h[0]) / 2, (t[1] + h[1]) / 2 + lift, (t[2] + h[2]) / 2];
    return join(root, join(bone(at, 0, 0, turn), bone([0, 0, 0], lean, this.twist)));
  }
  cord(root: readonly number[], lift = 0): Three[] {
    return this.p.slice(0, POINTS + 1).map((q, i) => moved(root, [q[0], q[1] + (lift * i) / POINTS, q[2]]));
  }
}

/** One coin: it falls, bounces, turns round and round and lies; or it rolls away. */
export class Coin {
  readonly p: number[];
  /** How far it lies: 0 on its edge, PI / 2 flat. */
  lean = 0;
  heading: number;
  roll = 0;
  gone = 0;
  private settled = 0;
  private spin: number;
  goal: Three | null = null;
  constructor(at: Three, readonly v: number[], readonly big: number, rng: Rng) {
    this.p = [...at];
    this.heading = rng() * 6.28;
    this.lean = rng() * 1.2;
    this.spin = (rng() - 0.5) * 40;
  }
  get radius(): number {
    return 0.021 * this.big;
  }
  step(dt: number): boolean {
    const { p, v, radius } = this;
    if (this.goal) {
      // Upright and off.
      this.lean += (0.1 - this.lean) * Math.min(1, dt * 7);
      const d = [this.goal[0] - p[0], this.goal[2] - p[2]];
      const far = Math.hypot(d[0], d[1]);
      const speed = Math.min(1.9, Math.hypot(v[0], v[2]) + dt * 2.6);
      [v[0], v[1], v[2]] = [(d[0] / (far || 1)) * speed, 0, (d[1] / (far || 1)) * speed];
      const turn = Math.atan2(d[1], d[0]) - this.heading;
      this.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 9);
      this.roll -= (speed * dt) / radius;
      if (far < 0.06) this.gone = 1;
    } else if (this.settled) return false;
    else v[1] -= 9.8 * dt;
    for (let k = 0; k < 3; k++) p[k] += v[k] * dt;
    const low = Math.abs(Math.cos(this.lean)) * radius + 0.002;
    if (this.goal) p[1] = low;
    else if (p[1] < low) {
      p[1] = low;
      const hit = -v[1];
      v[1] = hit > 0.35 ? hit * 0.42 : 0;
      v[0] *= 0.72;
      v[2] *= 0.72;
      this.spin = this.spin * 0.6 + v[0] * 9;
    }
    if (!this.goal) {
      this.heading += this.spin * dt;
      const flat = Math.PI / 2;
      if (p[1] <= low + 0.004) {
        this.lean += (flat - this.lean) * Math.min(1, dt * 5);
        this.spin *= Math.exp(-dt * 2.2);
        if (Math.abs(flat - this.lean) < 0.02 && Math.hypot(v[0], v[1], v[2]) < 0.05) {
          this.settled = 1;
          this.lean = flat;
        }
        v[0] *= Math.exp(-dt * 5);
        v[2] *= Math.exp(-dt * 5);
      } else this.lean += this.spin * 0.35 * dt;
    }
    return true;
  }
  into(s: Solid): void {
    const b = join(bone(this.p as unknown as Three, 0, -this.heading), bone([0, 0, 0], this.lean, 0, 0));
    const r = this.radius;
    const [first, thick] = [s.at.length / 12, 0.0032 * this.big];
    s.lathe([0, 0, 0], 2, [[0, -thick], [r * 0.93, -thick], [r, -thick * 0.6], [r, thick * 0.6], [r * 0.93, thick], [0, thick]], COIN, 0, 16);
    for (let i = first; i < s.at.length / 12; i++) {
      const k = i * 12;
      const [q, n] = [moved(b, [s.at[k], s.at[k + 1], s.at[k + 2]]), [0, 1, 2].map((r2) => b[r2 * 4] * s.at[k + 3] + b[r2 * 4 + 1] * s.at[k + 4] + b[r2 * 4 + 2] * s.at[k + 5])];
      s.at.splice(k, 6, ...q, ...n);
      s.at[k + 11] = 2;
    }
  }
}
