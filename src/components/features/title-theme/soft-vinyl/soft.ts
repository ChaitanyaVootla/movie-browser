/** Letters full of air (pure): points on springs that hang together, with as much air in them as somebody leaves. Css px, y down. */
import { clamp, smoothstep } from "../kit/geometry";
import type { Letter } from "./letters";

export interface Bag {
  r: number;
  first: number;
  count: number;
  /** 1 full, 0 empty, more: about to burst. */
  air: number;
  speed: number;
  /** What the air wants to be, and how fast it gets there. */
  want: number;
  stiff: number;
  mid: readonly [number, number];
  /** Its lowest point's height. */
  foot: number;
}
/** Half its thickness as it is now. */
export const thick = (b: Bag): number => b.r * (0.8 + 0.2 * Math.min(1, b.air) + 0.7 * Math.max(0, b.air - 1));
export interface Tube {
  a: number;
  b: number;
  bag: number;
}

const H = 1 / 120;

export class Soft {
  readonly bags: Bag[] = [];
  readonly tubes: Tube[] = [];
  readonly n: number;
  readonly x: Float64Array;
  readonly y: Float64Array;
  readonly vx: Float64Array;
  readonly vy: Float64Array;
  private readonly hx: number[] = [];
  private readonly hy: number[] = [];
  /** Where it lies without air. */
  private readonly lx: number[] = [];
  private readonly ly: number[] = [];
  private readonly of: number[] = [];
  private readonly tied: [number, number][] = [];
  private readonly apart: [number, number, number][] = [];
  private rest = 0;
  quiet = true;

  constructor(letters: readonly Letter[], left: number, top: number, unit: number, private readonly floor: number, rng: () => number) {
    for (const [i, l] of letters.entries()) {
      const first = this.hx.length;
      const xs = l.points.map((p) => left + p[0] * unit);
      const mid = (Math.min(...xs) + Math.max(...xs)) / 2;
      const ys = l.points.map((p) => top + p[1] * unit);
      const low = Math.max(...ys);
      const r = l.r * unit;
      const lean = rng() - 0.5;
      l.points.forEach((_, k) => {
        this.hx.push(xs[k]);
        this.hy.push(ys[k]);
        const up = low - ys[k];
        this.lx.push(mid + (xs[k] - mid) * 1.06 + up * lean * 0.34 + (rng() - 0.5) * r * 0.5);
        this.ly.push(low - up * 0.42 + (floor - low - r) * 0.62 + (rng() - 0.5) * r * 0.5);
        this.of.push(i);
      });
      for (const [a, b] of l.tubes) {
        this.tubes.push({ a: first + a, b: first + b, bag: i });
        this.tied.push([first + a, first + b]);
      }
      this.bags.push({ r, first, count: l.points.length, air: 1, speed: 0, want: 1, stiff: 60, mid: [mid, (Math.min(...ys) + low) / 2], foot: low });
    }
    this.n = this.hx.length;
    [this.x, this.y] = [Float64Array.from(this.hx), Float64Array.from(this.hy)];
    [this.vx, this.vy] = [new Float64Array(this.n), new Float64Array(this.n)];
    for (let i = 0; i < this.n; i++) {
      for (let j = i + 1; j < this.n; j++) {
        const [a, b] = [this.of[i], this.of[j]];
        if (a === b) continue;
        const d = Math.hypot(this.hx[i] - this.hx[j], this.hy[i] - this.hy[j]);
        const both = this.bags[a].r + this.bags[b].r;
        if (d < both * 2.4) this.apart.push([i, j, Math.min(d, both) * 0.98]);
      }
    }
  }

  /** The letter whose skin is nearest, and how far it is (negative inside). */
  near(x: number, y: number): { bag: number; far: number } {
    let [bag, far] = [0, Infinity];
    for (const t of this.tubes) {
      const [ax, ay] = [this.x[t.a], this.y[t.a]];
      const [ex, ey] = [this.x[t.b] - ax, this.y[t.b] - ay];
      const k = clamp(((x - ax) * ex + (y - ay) * ey) / (ex * ex + ey * ey || 1), 0, 1);
      const d = Math.hypot(x - ax - ex * k, y - ay - ey * k) - this.bags[t.bag].r;
      if (d < far) [bag, far] = [t.bag, d];
    }
    return { bag, far };
  }
  /** Pushes what lies within `reach` of a point: `out` away from it, and along (px, py). */
  push(x: number, y: number, reach: number, out: number, px = 0, py = 0): void {
    for (let i = 0; i < this.n; i++) {
      const [dx, dy] = [this.x[i] - x, this.y[i] - y];
      const d = Math.hypot(dx, dy);
      const k = 1 - smoothstep(0, reach, d);
      if (k <= 0) continue;
      this.vx[i] += ((dx / (d + 8)) * out + px) * k;
      this.vy[i] += ((dy / (d + 8)) * out + py) * k;
    }
    this.quiet = false;
  }
  fill(bag: number, want: number, stiff: number, kick = 0): void {
    const b = this.bags[bag];
    b.want = want;
    b.stiff = stiff;
    b.speed += kick;
    this.quiet = false;
  }
  /** As they are when nobody has touched them. */
  settle(): void {
    for (let i = 0; i < this.n; i++) [this.x[i], this.y[i], this.vx[i], this.vy[i]] = [this.hx[i], this.hy[i], 0, 0];
    for (const b of this.bags) [b.air, b.speed] = [1, 0];
    this.quiet = true;
  }

  /** True while anything moves. */
  step(dt: number): boolean {
    if (this.quiet) return false;
    this.rest += Math.min(dt, 0.05);
    while (this.rest >= H) {
      this.rest -= H;
      this.tick();
    }
    let most = 0;
    for (let i = 0; i < this.n; i++) most = Math.max(most, Math.hypot(this.vx[i], this.vy[i]), 6 * Math.hypot(this.x[i] - this.hx[i], this.y[i] - this.hy[i]));
    for (const b of this.bags) most = Math.max(most, 200 * Math.abs(b.air - 1), 200 * Math.abs(b.want - 1), 80 * Math.abs(b.speed));
    if (most < 1.6) this.settle();
    return !this.quiet;
  }

  private tick(): void {
    const { x, y, vx, vy } = this;
    for (const b of this.bags) {
      b.speed += ((b.want - b.air) * b.stiff - b.speed * 2 * 0.4 * Math.sqrt(b.stiff)) * H;
      b.air = clamp(b.air + b.speed * H, 0.02, 1.5);
    }
    const [fx, fy] = [new Float64Array(this.n), new Float64Array(this.n)];
    for (let i = 0; i < this.n; i++) {
      const b = this.bags[this.of[i]];
      const limp = 1 - smoothstep(0.12, 0.86, b.air);
      const more = 1 + Math.max(0, b.air - 1) * 0.42;
      const tx = b.mid[0] + (this.hx[i] - b.mid[0]) * more;
      const ty = b.foot + (this.hy[i] - b.foot) * more;
      const k = 210 * (1 - 0.62 * limp);
      // A small wobble goes on for long, a big one does not.
      const far = Math.hypot(tx - x[i], ty - y[i]);
      const c = 2 * Math.sqrt(k) * (0.16 + 0.62 * limp + 0.5 * smoothstep(0.4 * b.r, 2 * b.r, far) * (1 - limp));
      fx[i] = (tx + (this.lx[i] - tx) * limp - x[i]) * k - vx[i] * c;
      fy[i] = (ty + (this.ly[i] - ty) * limp - y[i]) * k - vy[i] * c;
    }
    // What hangs together goes together.
    for (const [a, b] of this.tied) {
      const [dx, dy] = [x[b] - this.hx[b] - x[a] + this.hx[a], y[b] - this.hy[b] - y[a] + this.hy[a]];
      const limp = this.bags[this.of[a]].air < 0.8 ? 0.15 : 1;
      const [px, py] = [(dx * 260 + (vx[b] - vx[a]) * 5) * limp, (dy * 260 + (vy[b] - vy[a]) * 5) * limp];
      fx[a] += px;
      fy[a] += py;
      fx[b] -= px;
      fy[b] -= py;
    }
    // Two letters cannot be in one place.
    for (const [a, b, need] of this.apart) {
      const [ba, bb] = [this.bags[this.of[a]], this.bags[this.of[b]]];
      const [dx, dy] = [x[b] - x[a], y[b] - y[a]];
      const d = Math.hypot(dx, dy) || 1;
      const gap = need * Math.min(1, ba.air, bb.air) * (1 + 0.5 * Math.max(0, ba.air - 1) + 0.5 * Math.max(0, bb.air - 1)) - d;
      if (gap <= 0) continue;
      const p = (gap * 900) / d;
      fx[a] -= dx * p;
      fy[a] -= dy * p;
      fx[b] += dx * p;
      fy[b] += dy * p;
    }
    for (let i = 0; i < this.n; i++) {
      vx[i] += fx[i] * H;
      vy[i] += fy[i] * H;
      x[i] += vx[i] * H;
      y[i] += vy[i] * H;
      const floor = this.floor - thick(this.bags[this.of[i]]);
      if (y[i] > floor) [y[i], vy[i]] = [floor, Math.min(0, vy[i])];
    }
  }
}
