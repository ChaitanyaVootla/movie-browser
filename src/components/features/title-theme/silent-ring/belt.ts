/** Rocks in the ring of dust: they drift, knock, get cut by a thin ring and make room for new ones. Css px, x right, y down, z to us. */
import { between, type Rng } from "../kit";

export type V3 = [number, number, number];
export type V4 = [number, number, number, number];

const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const times = (a: V3, b: V3): V3 => [a[0] * b[0], a[1] * b[1], a[2] * b[2]];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export function turn(q: V4, v: V3): V3 {
  const u: V3 = [q[0], q[1], q[2]];
  const c = cross(u, v);
  return plus(v, cross(u, plus(c, v, q[3])), 2);
}
const back = (q: V4, v: V3) => turn([-q[0], -q[1], -q[2], q[3]], v);
/** q turned on by the small turn w (radians about each axis). */
function turned(q: V4, w: V3, dt: number): V4 {
  const [x, y, z] = [(w[0] * dt) / 2, (w[1] * dt) / 2, (w[2] * dt) / 2];
  const r: V4 = [q[0] + x * q[3] + y * q[2] - z * q[1], q[1] + y * q[3] + z * q[0] - x * q[2], q[2] + z * q[3] + x * q[1] - y * q[0], q[3] - x * q[0] - y * q[1] - z * q[2]];
  const l = Math.hypot(...r);
  return [r[0] / l, r[1] / l, r[2] / l, r[3] / l];
}
export function anyTurn(rng: Rng): V4 {
  const a = Array.from({ length: 4 }, () => rng() + rng() + rng() - 1.5);
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l, a[3] / l];
}

/** Keeps what lies below d along n, in the rock's own measure (a ball of about 1). */
export type Cut = V4;

export interface Stone {
  /** Where it belongs; null = a piece on its way out. */
  home: V3 | null;
  at: V3;
  v: V3;
  w: V3;
  q: V4;
  r: number;
  size: V3;
  /** The middle of a piece, px beside the middle of the whole rock. */
  pivot: V3;
  shape: number;
  seed: number;
  cuts: Cut[];
  age: number;
  /** Seconds since the last cut. */
  hot: number;
  by: number[];
}
export interface Ring {
  id: number;
  at: V3;
  n: V3;
  r: number;
  v: number;
  most: number;
}
export interface Home {
  at: V3;
  r: number;
}

export const SHAPES = 5;
const GONE = 5.2;
const FASTEST = 340;
export const ARRIVES = 2.6;

export class Belt {
  stones: Stone[] = [];
  rings: Ring[] = [];
  /** While this runs nothing moves at all. */
  hush = 0;
  private waiting: { home: Home; t: number }[] = [];
  private count = 0;

  constructor(private readonly rng: Rng, private readonly homes: readonly Home[], private readonly from: V3, private readonly onKnock: (x: number, y: number, hard: number, r: number) => void, private readonly onCut: (s: Stone, n: V3) => void) {
    for (const h of homes) this.stones.push(this.fresh(h, true));
  }

  private fresh(h: Home, there: boolean): Stone {
    const { rng } = this;
    return {
      home: h.at, at: there ? [...h.at] : [this.from[0] + between(rng, -30, 10), this.from[1] + between(rng, -14, 14), this.from[2]], v: [0, 0, 0],
      w: [between(rng, -0.4, 0.4), between(rng, -0.5, 0.5), between(rng, -0.3, 0.3)].map((x) => x * (there ? 0.6 : 2.2)) as V3,
      q: anyTurn(rng), r: h.r, size: [between(rng, 0.78, 1.18), between(rng, 0.72, 1.05), between(rng, 0.78, 1.15)], pivot: [0, 0, 0],
      shape: Math.floor(rng() * SHAPES), seed: rng(), cuts: [], age: there ? 99 : 0, hot: 99, by: [],
    };
  }

  /** How big a rock shows: new ones come out of the far end of the belt. */
  grown(s: Stone): number {
    const t = Math.min(1, s.age / ARRIVES);
    return s.home ? 0.08 + 0.92 * t * t * (3 - 2 * t) : 1;
  }
  seen(s: Stone): number {
    return s.home ? Math.min(1, s.age / 0.5) : Math.min(1, Math.max(0, (GONE - s.age) / 1.7));
  }

  blast(at: V3, normals: readonly V3[], speed: number, most: number, hush: number): void {
    this.hush = hush;
    normals.forEach((n, i) => this.rings.push({ id: ++this.count, at, n: unit(n), r: 0, v: speed * (1 - i * 0.12), most }));
  }

  private cut(s: Stone, ring: Ring): Stone[] {
    s.by.push(ring.id);
    const { rng } = this;
    const out = unit(plus(s.at, ring.at, -1));
    if (s.cuts.length >= 3 || s.r < 9 || (s.cuts.length > 0 && s.r < 17)) {
      s.v = plus(s.v, out, 70);
      return [s];
    }
    // The ring's own plane where it meets the rock, else as near to it as leaves two real halves.
    const off = Math.min(s.r * 0.26, Math.max(-s.r * 0.26, dot(ring.n, plus(ring.at, s.at, -1)) + between(rng, -0.12, 0.12) * s.r));
    const n = back(s.q, ring.n);
    const own = times(n, plus([0, 0, 0], s.size, s.r));
    const long = Math.hypot(...own);
    const d = (off + dot(n, s.pivot)) / long;
    const plane: V3 = [own[0] / long, own[1] / long, own[2] / long];
    return [1, -1].map((side): Stone => {
      const shift = plus([0, 0, 0], n, -side * s.r * (s.cuts.length ? 0.24 : 0.36));
      const away = -side * between(rng, 16, 34) * (0.6 + 26 / (s.r + 16));
      return {
        ...s, home: null, by: [...s.by], age: 0, hot: 0, cuts: [...s.cuts, [plane[0] * side, plane[1] * side, plane[2] * side, d * side]],
        pivot: plus(s.pivot, shift), at: plus(s.at, turn(s.q, shift)),
        v: plus(plus(plus(s.v, [0, 0, 0]), ring.n, away), out, between(rng, 14, 30)),
        w: plus(plus([0, 0, 0], s.w, 0.5), cross(ring.n, out), side * between(rng, 0.25, 0.8)),
      };
    });
  }

  /** The hand shoves what is near it. */
  push(x: number, y: number, dx: number, dy: number, reach: number): void {
    for (const s of this.stones) {
      const [ox, oy] = [s.at[0] - x, s.at[1] - y];
      const far = Math.hypot(ox, oy);
      const f = Math.max(0, 1 - far / (reach + s.r));
      if (!f) continue;
      const light = Math.min(1.7, 44 / (s.r + 12));
      const [bx, by] = [(dx + (ox / (far || 1)) * Math.hypot(dx, dy) * 0.55) * f * light, (dy + (oy / (far || 1)) * Math.hypot(dx, dy) * 0.55) * f * light];
      // However wild the hand: a rock stays in the picture.
      const v = Math.hypot(s.v[0] + bx, s.v[1] + by);
      const cap = Math.min(1, FASTEST / (v || 1));
      s.v = [(s.v[0] + bx) * cap, (s.v[1] + by) * cap, s.v[2]];
      s.w = [s.w[0] - by * 0.012, s.w[1] + bx * 0.012, s.w[2] + (ox * by - oy * bx) * 0.00012];
    }
  }

  /** Two neighbours drift into each other. */
  nudge(which: number): void {
    const big = this.stones.filter((s) => s.home && s.r > 16);
    const a = big[which % Math.max(1, big.length)];
    if (!a) return;
    const b = big.filter((s) => s !== a).sort((p, q) => Math.hypot(p.at[0] - a.at[0], p.at[1] - a.at[1]) - Math.hypot(q.at[0] - a.at[0], q.at[1] - a.at[1]))[0];
    if (!b) return;
    const to = unit([b.at[0] - a.at[0], b.at[1] - a.at[1], 0]);
    const gap = Math.max(20, Math.hypot(b.at[0] - a.at[0], b.at[1] - a.at[1]) - a.r - b.r);
    a.v = plus(a.v, to, 70 + gap * 1.5);
    b.v = plus(b.v, to, -(30 + gap * 0.9));
    for (const s of this.stones) s.w = plus(s.w, [between(this.rng, -0.5, 0.5), between(this.rng, -0.7, 0.7), between(this.rng, -0.3, 0.3)]);
  }

  step(dt: number): boolean {
    if (this.hush > 0) {
      this.hush -= dt;
      return true;
    }
    let moves = this.rings.length > 0 || this.waiting.length > 0;
    for (const ring of this.rings) {
      ring.r += ring.v * dt;
      const next: Stone[] = [];
      for (const s of this.stones) {
        if (s.by.includes(ring.id) || ring.r < Math.hypot(s.at[0] - ring.at[0], s.at[1] - ring.at[1], (s.at[2] - ring.at[2]) * 0.4)) {
          next.push(s);
          continue;
        }
        if (s.home) this.waiting.push({ home: { at: s.home, r: s.r }, t: between(this.rng, 0.7, 2) });
        s.home = null;
        s.age = Math.min(s.age, 0);
        const parts = this.cut(s, ring);
        this.onCut(s, ring.n);
        next.push(...parts);
      }
      this.stones = next;
    }
    this.rings = this.rings.filter((r) => r.r < r.most);
    if (!this.rings.length) {
      for (const w of this.waiting) if ((w.t -= dt) <= 0) this.stones.push(this.fresh(w.home, false));
      this.waiting = this.waiting.filter((w) => w.t > 0);
    }
    this.knocks();
    for (const s of this.stones) {
      s.age += dt;
      s.hot += dt;
      if (s.home) {
        const pull = s.age < ARRIVES + 1 ? 3.2 : 1.9;
        s.v = plus(s.v, plus(s.home, s.at, -1), pull * dt);
        s.v = plus([0, 0, 0], s.v, Math.exp(-dt * (s.age < ARRIVES + 1 ? 3 : 1.75)));
        s.w = plus([0, 0, 0], s.w, Math.exp(-dt * 0.8));
        const near = Math.hypot(...plus(s.home, s.at, -1)) < 0.8 && Math.hypot(...s.v) < 1.1 && Math.hypot(...s.w) < 0.03 && s.age > ARRIVES;
        if (near) {
          s.v = [0, 0, 0];
          s.w = [0, 0, 0];
        } else moves = true;
      } else moves = true;
      s.at = plus(s.at, s.v, dt);
      s.q = turned(s.q, s.w, dt);
    }
    this.stones = this.stones.filter((s) => s.home || s.age < GONE);
    return moves;
  }

  private knocks(): void {
    const all = this.stones.filter((s) => s.home && s.age > ARRIVES * 0.8);
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
      const [a, b] = [all[i], all[j]];
      const d: V3 = [b.at[0] - a.at[0], b.at[1] - a.at[1], (b.at[2] - a.at[2]) * 0.25];
      const far = Math.hypot(...d);
      const over = (a.r + b.r) * 0.9 - far;
      if (over <= 0) continue;
      const n = unit(d);
      const [ma, mb] = [a.r ** 3, b.r ** 3];
      const hard = -dot(plus(b.v, a.v, -1), n);
      if (hard <= 0) continue;
      const j2 = (1.45 * hard) / (1 / ma + 1 / mb);
      a.v = plus(a.v, n, -j2 / ma);
      b.v = plus(b.v, n, j2 / mb);
      const spin = Math.min(1.6, hard * 0.01);
      a.w = plus(a.w, cross(n, [0, 0, 1]), spin);
      b.w = plus(b.w, cross(n, [0, 0, 1]), spin * 1.3);
      if (hard > 26) this.onKnock(a.at[0] + n[0] * a.r, a.at[1] + n[1] * a.r, hard, Math.min(a.r, b.r));
    }
  }
}
