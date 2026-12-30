/** A heavy sheet of ring mail that hangs from its upper edge (pure): it folds, swings, is pushed, falls in a heap and is drawn up again. Css px, z towards us. */
import { clamp, smoothstep } from "../kit/geometry";

export interface Hang {
  left: number;
  right: number;
  top: number;
  /** Where the lower hem hangs, and the ground it can fall on. */
  hem: number;
  ground: number;
  /** The title's box: calm there, deep folds beside it. */
  calm: { from: number; to: number };
  /** 1 on a desktop, less on a phone. */
  size: number;
}

const GRAVITY = 2300;
const STEP = 1 / 120;
/** Css px a step: it is heavy. */
const FASTEST = 9;
const UP = 4;
/** Seconds after the last touch until it is laid to rest. */
const LAID = 4.2;

export class Cloth {
  readonly cols: number;
  readonly rows: number;
  /** Length along the folds and downwards, css px. */
  readonly wide: number;
  readonly high: number;
  readonly at: Float32Array;
  private readonly was: Float32Array;
  /** Where every knot hangs at rest, and the small slant of its folds that is only drawn. */
  readonly rest: Float32Array;
  readonly slant: Float32Array;
  private readonly du: number;
  private readonly dv: number;
  private owed = 0;
  /** How it is held: hanging, let go, lying, or drawn up by 0..1. */
  mode: "hangs" | "falls" | "rises" = "hangs";
  private lift = 1;
  /** Seconds since something touched it. */
  private idle = 0;
  moving = false;

  constructor(readonly hang: Hang) {
    const { left, right, top, hem, calm, size } = hang;
    const depth = (x: number) => size * (13 + 27 * smoothstep(calm.to - 30, calm.to + 80, x) + 14 * (1 - smoothstep(calm.from - 30, calm.from + 20, x)));
    const line: [number, number][] = [];
    let turn = 0.6;
    for (let x = left; x < right; x += 1) {
      line.push([x, Math.sin(turn) * depth(x) + 5 * size * Math.sin(x * 0.021)]);
      // The folds get narrower towards the free edge.
      turn += ((Math.PI * 2) / (size * (150 - 62 * smoothstep(calm.to, right, x)))) * (0.8 + 0.4 * Math.sin(x * 0.013 + 1.1));
    }
    const long = [0];
    for (let i = 1; i < line.length; i++) long.push(long[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    this.wide = long[long.length - 1];
    this.high = hem - top;
    this.cols = Math.round(clamp(this.wide / 17, 18, 52));
    this.rows = Math.round(clamp(this.high / 19, 16, 32));
    this.du = this.wide / (this.cols - 1);
    this.dv = this.high / (this.rows - 1);
    const n = this.cols * this.rows * 3;
    this.rest = new Float32Array(n);
    this.slant = new Float32Array(n);
    for (let i = 0, k = 0; i < this.cols; i++) {
      while (k < long.length - 2 && long[k + 1] < i * this.du) k++;
      const [x, z] = line[Math.min(k + 1, line.length - 1)];
      for (let j = 0; j < this.rows; j++) {
        const o = (j * this.cols + i) * 3;
        const down = j / (this.rows - 1);
        this.rest.set([x, top + j * this.dv, z], o);
        const loose = smoothstep(calm.to - 40, right, x) * size;
        this.slant.set([loose * (18 * Math.sin(down * 3.4 + i * 0.22) - 26 * down * down), -loose * 14 * down * down, size * 9 * Math.sin(i * 0.5 + down * 5) * down], o);
      }
    }
    this.at = this.rest.slice();
    this.was = this.rest.slice();
  }

  private each(x: number, y: number, r: number, run: (o: number, k: number) => void): void {
    for (let j = 1; j < this.rows; j++) for (let i = 0; i < this.cols; i++) {
      const o = (j * this.cols + i) * 3;
      const d = ((this.at[o] - x) ** 2 + (this.at[o + 1] - y) ** 2) / (r * r);
      if (d < 1) run(o, (1 - d) ** 2);
    }
    this.moving = true;
    this.idle = 0;
  }

  /** The hand takes it along: by dx, dy, and presses it in. */
  drag(x: number, y: number, dx: number, dy: number, r: number, deep: number): void {
    const { at, was } = this;
    const { rest } = this;
    const far = 125 * this.hang.size;
    this.each(x, y, r, (o, near) => {
      // The further it is from where it hangs, the heavier it gets.
      const off = Math.hypot(at[o] + dx - rest[o], at[o + 1] + dy - rest[o + 1]) / far;
      const k = near * Math.max(0, 1 - off * off);
      at[o] += dx * k * 0.95;
      at[o + 1] += dy * k * 0.6;
      was[o] += dx * k * 0.93;
      was[o + 1] += dy * k * 0.59;
      const press = deep * k * Math.max(0, 1 - (rest[o + 2] - at[o + 2]) / (far * 0.6));
      at[o + 2] -= press;
      was[o + 2] -= press;
    });
  }

  /** A blow: px/s. */
  blow(x: number, y: number, r: number, vx: number, vy: number, vz: number): void {
    const { was } = this;
    this.each(x, y, r, (o, k) => {
      was[o] -= vx * k * STEP;
      was[o + 1] -= vy * k * STEP;
      was[o + 2] -= vz * k * STEP;
    });
  }

  /** `lift` 0 lies on the ground .. 1 hangs. */
  hold(mode: Cloth["mode"], lift = 1): void {
    this.mode = mode;
    this.lift = lift;
    this.moving = true;
    this.idle = 0;
  }

  /** The height of the heap under a row where it lies. */
  private floor(i: number, j: number): number {
    const bump = 0.62 + 0.3 * Math.sin(i * 0.47 + 0.8) + 0.22 * Math.sin(i * 1.13);
    return this.hang.ground - (this.rows - 1 - j) * 4 * this.hang.size * bump;
  }

  step(dt: number): void {
    if (!this.moving) return;
    if (this.idle > LAID && this.mode === "hangs") {
      this.settle(dt);
      return;
    }
    this.owed = Math.min(this.owed + dt, STEP * 4);
    for (; this.owed >= STEP; this.owed -= STEP) this.once();
  }

  /** The last few px without the links' trembling: softly into its folds, then it sleeps. */
  private settle(dt: number): void {
    const { at, was, rest } = this;
    const k = 1 - Math.exp(-dt * 5);
    let off = 0;
    for (let o = 0; o < at.length; o++) {
      at[o] += (rest[o] - at[o]) * k;
      off = Math.max(off, Math.abs(at[o] - rest[o]));
    }
    if (off < 0.4) {
      at.set(rest);
      this.moving = false;
    }
    was.set(at);
  }

  /** One fixed step. */
  private once(): void {
    const { at, was, rest, cols, rows, mode } = this;
    const free = mode === "falls";
    this.idle += STEP;
    // Links are never quite at rest under their own weight: after a while it is laid into its folds.
    const calm = mode === "hangs" ? 0.05 * smoothstep(2, LAID, this.idle) : 0;
    const keep = Math.exp(-STEP * (free ? 0.4 : 1.7));
    const g = (free ? 1.45 : 1) * GRAVITY * STEP * STEP;
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const o = (j * cols + i) * 3;
      if (j === 0 && !free) {
        const low = this.floor(i, 0);
        at[o] = was[o] = rest[o];
        at[o + 1] = was[o + 1] = low + (rest[o + 1] - low) * this.lift;
        at[o + 2] = was[o + 2] = rest[o + 2];
        continue;
      }
      for (let c = 0; c < 3; c++) {
        const v = clamp((at[o + c] - was[o + c]) * keep, c === 1 ? -UP : -FASTEST, c === 1 && free ? 40 : FASTEST);
        was[o + c] = at[o + c];
        // Towards its own fold, weakly: friction between the rings keeps old folds.
        at[o + c] += v + (c === 1 ? g : (rest[o + c] - at[o + c]) * (c === 0 ? 0.0009 : 0.0016)) + (rest[o + c] - at[o + c]) * calm;
      }
      if (mode === "hangs") continue;
      const low = this.floor(i, j);
      if (at[o + 1] > low) {
        at[o + 1] = low;
        was[o + 1] = low;
        was[o] = at[o] - (at[o] - was[o]) * 0.5;
        at[o + 2] += (((j >> 1) % 2 ? 1 : -1) * 34 * this.hang.size - at[o + 2]) * 0.12;
        was[o + 2] = at[o + 2];
      }
    }
    for (let k = 0; k < 4; k++) {
      // From the top down: a hanging sheet that does not stretch.
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const o = (j * cols + i) * 3;
        if (i + 1 < cols) this.tie(o, o + 3, this.du, 0.5, j === 0 && !free);
        if (j + 1 < rows) this.tie(o, o + cols * 3, this.dv, j === 0 && !free ? 0 : 0.36, false);
      }
    }
  }

  /** Two knots keep their distance; `share` of it is the first one's to go. */
  private tie(a: number, b: number, long: number, share: number, both: boolean): void {
    if (both) return;
    const { at } = this;
    const [x, y, z] = [at[b] - at[a], at[b + 1] - at[a + 1], at[b + 2] - at[a + 2]];
    const d = Math.sqrt(x * x + y * y + z * z) || 1;
    // Rings can slide together, not apart.
    const k = d > long ? (d - long) / d : ((d - long) / d) * 0.25;
    at[a] += x * k * share;
    at[a + 1] += y * k * share;
    at[a + 2] += z * k * share;
    at[b] -= x * k * (1 - share);
    at[b + 1] -= y * k * (1 - share);
    at[b + 2] -= z * k * (1 - share);
  }
}
