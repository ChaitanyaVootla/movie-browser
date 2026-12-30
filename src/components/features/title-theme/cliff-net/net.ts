/** The net itself (pure): thick rope in square meshes. Its places are pulled, passed on along the ropes, and find back. */
import { clamp, smoothstep } from "../kit/geometry";

const STEP = 1 / 120;
/** How fast a tug runs along the ropes: meshes a second, about. */
const PACE = 11;

/** A number of its own for a place, 0..1, the same on every visit. */
const own = (i: number, j: number, k: number) => {
  const v = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

export interface Weave {
  /** The upright ropes from left to right, the rungs from above down, css px. */
  xs: readonly number[];
  ys: readonly number[];
  /** Rungs that carry the title: these numbers of `ys`, straight between `from` and `to`. */
  firm: readonly number[];
  from: number;
  to: number;
  /** Half the thickness of a rope. */
  r: number;
}

/** A place where two ropes cross (both numbers even), or halfway between two. */
export class Net {
  readonly across: number;
  readonly down: number;
  readonly rest: Float32Array;
  readonly off: Float32Array;
  private readonly v: Float32Array;
  /** What hangs on it: css px/s², three numbers a place. */
  readonly load: Float32Array;
  readonly mesh: number;
  private owed = 0;
  private grip: { i: number; j: number; x: number; y: number; to: [number, number, number] } | null = null;
  moving = true;

  constructor(readonly weave: Weave) {
    const { xs, ys, firm, from, to, r } = weave;
    this.across = xs.length * 2 - 1;
    this.down = ys.length * 2 - 1;
    this.mesh = (ys[ys.length - 1] - ys[0]) / (ys.length - 1);
    const n = this.across * this.down * 3;
    [this.rest, this.off, this.v, this.load] = [0, 1, 2, 3].map(() => new Float32Array(n));
    for (let j = 0; j < this.down; j++) for (let i = 0; i < this.across; i++) {
      const o = this.at(i, j);
      const [a, b] = [Math.floor(i / 2), Math.floor(j / 2)];
      let x = i % 2 ? (xs[a] + xs[a + 1]) / 2 : xs[a];
      let y = j % 2 ? (ys[b] + ys[b + 1]) / 2 : ys[b];
      const taut = j % 2 === 0 && firm.includes(b) ? smoothstep(from - 120, from - 10, x) * (1 - smoothstep(to + 10, to + 90, x)) : 0;
      // Nothing that hangs is straight: every mesh sags a little, no two alike.
      x += (own(i, 0, 1) - 0.5) * r * 1.4 + (own(i, j, 2) - 0.5) * r * (i % 2 ? 0.4 : 1);
      y += (1 - taut) * ((own(i, j, 3) - 0.5) * r * 1.3 + (i % 2 ? r * (0.9 + 0.9 * own(i, j, 4)) : 0));
      this.rest.set([x, y, r * (i % 2 ? 2.5 : 2.9) + r * 1.3 * own(i, j, 5)], o);
    }
  }

  at(i: number, j: number): number {
    return (j * this.across + i) * 3;
  }
  private there = (i: number, j: number) => i >= 0 && j >= 0 && i < this.across && j < this.down && !(i % 2 && j % 2);

  place(i: number, j: number, c: number): number {
    const o = this.at(i, j) + c;
    return this.rest[o] + this.off[o];
  }

  nearest(x: number, y: number): { i: number; j: number; far: number } {
    let best = { i: 0, j: 0, far: Infinity };
    for (let j = 1; j < this.down; j++) for (let i = 0; i < this.across; i++) {
      if (!this.there(i, j)) continue;
      const far = Math.hypot(this.place(i, j, 0) - x, this.place(i, j, 1) - y);
      if (far < best.far) best = { i, j, far };
    }
    return best;
  }

  /** The hand holds the rope next to it and takes it along; pulled too far, the rope slips out and it takes the next. */
  pull(from: { x: number; y: number }, to: { x: number; y: number }): { x: number; y: number } | null {
    let slipped = null;
    if (!this.grip) {
      const n = this.nearest(from.x, from.y);
      this.grip = { i: n.i, j: n.j, x: from.x, y: from.y, to: [0, 0, 0] };
    }
    const g = this.grip;
    const [dx, dy] = [to.x - g.x, to.y - g.y];
    const far = Math.hypot(dx, dy);
    const most = this.mesh * 1.25;
    if (far > most) {
      slipped = { x: this.place(g.i, g.j, 0), y: this.place(g.i, g.j, 1) };
      this.grip = null;
    } else g.to = [dx, dy, Math.min(26, far * 0.4)];
    this.moving = true;
    return slipped;
  }
  get held(): boolean {
    return this.grip !== null;
  }
  letGo(): void {
    this.grip = null;
  }

  /** A jerk at one place, css px/s. */
  jerk(i: number, j: number, vx: number, vy: number, vz: number, wide = this.mesh * 0.7): void {
    const [x, y] = [this.place(i, j, 0), this.place(i, j, 1)];
    for (let b = 1; b < this.down; b++) for (let a = 0; a < this.across; a++) {
      const k = Math.exp(-(((this.place(a, b, 0) - x) ** 2 + (this.place(a, b, 1) - y) ** 2) / wide ** 2));
      if (k < 0.02) continue;
      [vx, vy, vz].forEach((s, c) => (this.v[this.at(a, b) + c] += s * k));
    }
    this.moving = true;
  }

  step(dt: number): void {
    this.owed = Math.min(this.owed + dt, STEP * 7);
    let most = 0;
    for (; this.owed >= STEP; this.owed -= STEP) most = Math.max(most, this.once());
    this.moving = most > 1.4 || this.grip !== null || this.load.some((f) => f !== 0);
    if (!this.moving) this.v.fill(0);
  }

  private once(): number {
    const { off, v, load, rest, across, down } = this;
    const pass = (PACE * 2) ** 2 * 0.92;
    const g = this.grip;
    let most = 0;
    for (let j = 1; j < down; j++) {
      // Far below it swings wider than near the edge it hangs from.
      const home = 62 - 44 * Math.min(1, j / 14);
      for (let i = 0; i < across; i++) {
        if (!this.there(i, j)) continue;
        const o = this.at(i, j);
        const nexts = j % 2 === 0 ? (i % 2 === 0 ? [[i - 1, j], [i + 1, j], [i, j - 1], [i, j + 1]] : [[i - 1, j], [i + 1, j]]) : [[i, j - 1], [i, j + 1]];
        for (let c = 0; c < 3; c++) {
          let f = -off[o + c] * home - v[o + c] * 3.4 + load[o + c];
          for (const [a, b] of nexts) if (this.there(a, b)) f += (off[this.at(a, b) + c] - off[o + c]) * pass;
          v[o + c] = clamp(v[o + c] + f * STEP, -1500, 1500);
        }
      }
    }
    for (let j = 1; j < down; j++) for (let i = 0; i < across; i++) {
      if (!this.there(i, j)) continue;
      const o = this.at(i, j);
      for (let c = 0; c < 3; c++) off[o + c] = clamp(off[o + c] + v[o + c] * STEP, -150, 150);
      // The rock.
      const least = this.weave.r * 1.1 - rest[o + 2];
      if (off[o + 2] < least) {
        off[o + 2] = least;
        v[o + 2] *= -0.25;
      }
      most = Math.max(most, Math.abs(v[o]), Math.abs(v[o + 1]), Math.abs(v[o + 2]) * 0.6, Math.hypot(off[o], off[o + 1]) * 2.2);
    }
    if (g) {
      const o = this.at(g.i, g.j);
      for (let c = 0; c < 3; c++) {
        const by = (g.to[c] - off[o + c]) * 0.22;
        off[o + c] += by;
        v[o + c] = by / STEP * 0.5;
      }
    }
    return most;
  }

  /** How far a rung has been moved at `x`: across, down. Between two places in a straight line. */
  shift(row: number, x: number): [number, number] {
    const j = row * 2;
    let i = 0;
    while (i < this.across - 2 && this.rest[this.at(i + 1, j)] < x) i++;
    const [a, b] = [this.at(i, j), this.at(i + 1, j)];
    const k = clamp((x - this.rest[a]) / (this.rest[b] - this.rest[a] || 1), 0, 1);
    const y = this.rest[a + 1] + (this.rest[b + 1] - this.rest[a + 1]) * k - this.weave.ys[row];
    return [this.off[a] + (this.off[b] - this.off[a]) * k, y + this.off[a + 1] + (this.off[b + 1] - this.off[a + 1]) * k];
  }
}
