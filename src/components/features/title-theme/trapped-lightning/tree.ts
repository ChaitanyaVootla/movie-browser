/**
 * Lichtenberg figures (pure). A discharge in a clear block takes the easiest way through a material that resists by chance:
 * cheapest ways from the root through a net of points, and where many ways share a piece, the piece is thick.
 */
import type { Point } from "../kit/geometry";

export interface Net {
  x: Float32Array;
  y: Float32Array;
  /** Eight neighbours each, -1 for none. */
  near: Int32Array;
  /** How much the material resists there: it is not the same everywhere, the figure leaves places out. */
  hard: Float32Array;
  gap: number;
}
export interface Twig {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /** 0 the finest, 1 the trunk. */
  thick: number;
  /** When the discharge gets there, 0..1. */
  at: number;
}
export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** About `n` points in the box, some missing: the figure needs holes. */
export function makeNet(b: Box, n: number, rng: () => number): Net {
  const gap = Math.max(4, Math.sqrt(((b.x1 - b.x0) * (b.y1 - b.y0)) / n));
  const [cols, rows] = [Math.max(2, Math.floor((b.x1 - b.x0) / gap)), Math.max(2, Math.floor((b.y1 - b.y0) / gap))];
  const total = cols * rows;
  const net: Net = { x: new Float32Array(total), y: new Float32Array(total), near: new Int32Array(total * 8).fill(-1), hard: new Float32Array(total), gap };
  const lumps = Array.from({ length: Math.max(4, Math.round(((b.x1 - b.x0) * (b.y1 - b.y0)) / (gap * gap * 130))) }, () => [b.x0 + rng() * (b.x1 - b.x0), b.y0 + rng() * (b.y1 - b.y0), gap * (3 + 5 * rng())] as const);
  const open = Array.from({ length: total }, () => rng() > 0.13);
  for (let i = 0; i < total; i++) {
    const [c, r] = [i % cols, Math.floor(i / cols)];
    net.x[i] = b.x0 + (c + 0.5 + (rng() - 0.5) * 0.95) * gap;
    net.y[i] = b.y0 + (r + 0.5 + (rng() - 0.5) * 0.95) * gap;
    net.hard[i] = 1 + lumps.reduce((m, [x, y, r]) => m + 2.6 * Math.exp(-((net.x[i] - x) ** 2 + (net.y[i] - y) ** 2) / (r * r)), 0);
    if (!open[i]) continue;
    let k = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        const [cc, rr] = [c + dc, r + dr];
        if ((dc || dr) && cc >= 0 && rr >= 0 && cc < cols && rr < rows && open[rr * cols + cc]) net.near[i * 8 + k++] = rr * cols + cc;
      }
    }
  }
  return net;
}

export function nearest(net: Net, p: Point): number {
  let [best, far] = [0, Infinity];
  for (let i = 0; i < net.x.length; i++) {
    if (net.near[i * 8] < 0) continue;
    const d = (net.x[i] - p.x) ** 2 + (net.y[i] - p.y) ** 2;
    if (d < far) [best, far] = [i, d];
  }
  return best;
}

/** A small heap of [cost, node]. */
class Heap {
  private readonly c: number[] = [];
  private readonly n: number[] = [];
  get size() {
    return this.c.length;
  }
  push(cost: number, node: number) {
    let i = this.c.length;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (this.c[up] <= cost) break;
      [this.c[i], this.n[i]] = [this.c[up], this.n[up]];
      i = up;
    }
    [this.c[i], this.n[i]] = [cost, node];
  }
  pop(): readonly [number, number] {
    const top = [this.c[0], this.n[0]] as const;
    const [cost, node] = [this.c.pop() ?? 0, this.n.pop() ?? 0];
    const size = this.c.length;
    if (size) {
      let i = 0;
      for (;;) {
        let k = 2 * i + 1;
        if (k >= size) break;
        if (k + 1 < size && this.c[k + 1] < this.c[k]) k++;
        if (this.c[k] >= cost) break;
        [this.c[i], this.n[i]] = [this.c[k], this.n[k]];
        i = k;
      }
      [this.c[i], this.n[i]] = [cost, node];
    }
    return top;
  }
}

export interface Growth {
  roots: readonly Point[];
  /** Px it gets on average. */
  reach: number;
  /** It strikes through to here: these ways become trunks. */
  through?: readonly Point[];
  /** How many times stronger the current is. */
  bold?: number;
}

/** The figure, in the order in which it grows. */
export function growTree(net: Net, { roots, reach, through = [], bold = 1 }: Growth, rng: () => number): Twig[] {
  const total = net.x.length;
  const cost = new Float32Array(total).fill(Infinity);
  const from = new Int32Array(total).fill(-1);
  const root = new Int32Array(total).fill(-1);
  // Round its root the discharge breaks through anything: no touch may come to nothing.
  const free = roots.length < 30 ? reach * 0.2 : 0;
  const near = (i: number) => free > 0 && roots.some((p) => Math.hypot(net.x[i] - p.x, net.y[i] - p.y) < free);
  const resist = Float32Array.from({ length: total }, (_, i) => (0.3 + 2.5 * rng() ** 2) * (near(i) ? 1 : free ? net.hard[i] : Math.sqrt(net.hard[i])));
  const done: number[] = [];
  const heap = new Heap();
  roots.forEach((p, i) => {
    const n = nearest(net, p);
    if (cost[n] === 0) return;
    [cost[n], root[n]] = [0, i];
    heap.push(0, n);
  });
  const settled = new Uint8Array(total);
  const most = reach * 0.72;
  while (heap.size) {
    const [c, n] = heap.pop();
    if (settled[n]) continue;
    settled[n] = 1;
    done.push(n);
    for (let k = n * 8; k < n * 8 + 8 && net.near[k] >= 0; k++) {
      const m = net.near[k];
      if (settled[m]) continue;
      const next = c + Math.hypot(net.x[m] - net.x[n], net.y[m] - net.y[n]) * (resist[m] + resist[n]) * 0.5;
      if (next < cost[m] && next < most) {
        [cost[m], from[m], root[m]] = [next, n, root[n]];
        heap.push(next, m);
      }
    }
  }
  const flow = new Float32Array(total);
  for (let i = done.length - 1; i >= 0; i--) {
    const n = done[i];
    flow[n] += 1;
    if (from[n] >= 0) flow[from[n]] += flow[n];
  }
  for (const p of through) {
    // Not the nearest point of the net but the nearest the discharge has reached.
    let [n, far] = [-1, Infinity];
    for (const m of done) {
      const d = (net.x[m] - p.x) ** 2 + (net.y[m] - p.y) ** 2;
      if (d < far) [n, far] = [m, d];
    }
    for (; n >= 0; n = from[n]) flow[n] += done.length * 0.3;
  }
  const last = done.length ? Math.max(1, cost[done[done.length - 1]]) : 1;
  const whole = Math.max(60, done.length / Math.max(1, roots.length * 0.5)) / bold;
  const twigs: Twig[] = [];
  for (const n of done) {
    const f = from[n];
    if (f < 0) continue;
    twigs.push({ x0: net.x[f], y0: net.y[f], x1: net.x[n], y1: net.y[n], thick: Math.min(1, (flow[n] / whole) ** 0.46), at: cost[n] / last });
    // Hairs at the ends make it look like frost.
    if (flow[n] > 3 || rng() < 0.4) continue;
    const a = Math.atan2(net.y[n] - net.y[f], net.x[n] - net.x[f]) + (rng() - 0.5) * 1.8;
    const l = net.gap * (0.35 + 0.6 * rng());
    twigs.push({ x0: net.x[n], y0: net.y[n], x1: net.x[n] + Math.cos(a) * l, y1: net.y[n] + Math.sin(a) * l, thick: 0, at: cost[n] / last });
  }
  return twigs;
}
