/** The title's outline: the logo's alpha as closed rings (marching squares), thinned out, one tower per letter. Pure. */
import type { Point } from "../kit";

const INK = 128;

export interface Tower {
  /** The outer edge first, then the light wells inside it. In shares of the logo; the inside is always on the same hand. */
  rings: Point[][];
  /** Its box in shares of the logo. */
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Twice the signed area. */
export function area(ring: readonly Point[]): number {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += ring[j].x * ring[i].y - ring[i].x * ring[j].y;
  return sum;
}

export function inside(ring: readonly Point[], x: number, y: number): boolean {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [p, q] = [ring[i], ring[j]];
    if (p.y > y !== q.y > y && x < ((q.x - p.x) * (y - p.y)) / (q.y - p.y) + p.x) odd = !odd;
  }
  return odd;
}

/** Every edge between ink and air as a closed ring, in pixels, the ink on the right hand of the way. */
export function ringsOf(alpha: ArrayLike<number>, w: number, h: number): Point[][] {
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : alpha[y * w + x]);
  // One crossing per side of a cell: from[side] -> to[side], keyed by the side's own place.
  const W = w + 2;
  const next = new Map<number, number>();
  const key = (x: number, y: number, down: boolean) => ((y + 1) * W + (x + 1)) * 2 + (down ? 1 : 0);
  for (let y = -1; y < h; y++) {
    for (let x = -1; x < w; x++) {
      const [a, b, c, d] = [at(x, y) > INK, at(x + 1, y) > INK, at(x + 1, y + 1) > INK, at(x, y + 1) > INK];
      const n = (a ? 8 : 0) + (b ? 4 : 0) + (c ? 2 : 0) + (d ? 1 : 0);
      if (n === 0 || n === 15) continue;
      const [top, left, right, foot] = [key(x, y, false), key(x, y, true), key(x + 1, y, true), key(x, y + 1, false)];
      const go = (from: number, to: number) => next.set(from, to);
      switch (n) {
        case 8: go(left, top); break;
        case 4: go(top, right); break;
        case 2: go(right, foot); break;
        case 1: go(foot, left); break;
        case 12: go(left, right); break;
        case 6: go(top, foot); break;
        case 3: go(right, left); break;
        case 9: go(foot, top); break;
        case 7: go(top, left); break;
        case 11: go(right, top); break;
        case 13: go(foot, right); break;
        case 14: go(left, foot); break;
        case 10: go(left, top); go(right, foot); break;
        case 5: go(top, right); go(foot, left); break;
      }
    }
  }
  const place = (k: number): Point => {
    const cell = k >> 1;
    const [x, y] = [(cell % W) - 1, Math.floor(cell / W) - 1];
    const [p, q] = k & 1 ? [at(x, y), at(x, y + 1)] : [at(x, y), at(x + 1, y)];
    const t = p === q ? 0.5 : (INK + 0.5 - p) / (q - p);
    // Pixel centres lie half a pixel in.
    return k & 1 ? { x: x + 0.5, y: y + 0.5 + t } : { x: x + 0.5 + t, y: y + 0.5 };
  };
  const rings: Point[][] = [];
  for (const start of [...next.keys()]) {
    if (!next.has(start)) continue;
    const ring: Point[] = [];
    let k: number | undefined = start;
    while (k !== undefined && next.has(k)) {
      ring.push(place(k));
      const to: number | undefined = next.get(k);
      next.delete(k);
      k = to;
    }
    if (ring.length > 8) rings.push(ring.reverse());
  }
  return rings;
}

/** Douglas and Peucker on a closed ring: no point of it lies further than `slack` from the result. */
export function thin(ring: readonly Point[], slack: number): Point[] {
  const n = ring.length;
  if (n < 5) return [...ring];
  // Two points far apart are kept: the leftmost and the one furthest from it.
  let a = 0;
  ring.forEach((p, i) => (a = p.x < ring[a].x ? i : a));
  let b = a;
  let far = -1;
  ring.forEach((p, i) => {
    const d = Math.hypot(p.x - ring[a].x, p.y - ring[a].y);
    if (d > far) [far, b] = [d, i];
  });
  const keep = new Uint8Array(n);
  keep[a] = keep[b] = 1;
  const work: [number, number][] = [[a, b > a ? b : b + n], [b, a > b ? a : a + n]];
  while (work.length) {
    const [i, j] = work.pop() ?? [0, 0];
    const [p, q] = [ring[i % n], ring[j % n]];
    const [dx, dy] = [q.x - p.x, q.y - p.y];
    const len = Math.hypot(dx, dy) || 1;
    let [worst, at] = [slack, -1];
    for (let k = i + 1; k < j; k++) {
      const r = ring[k % n];
      const d = Math.abs((r.x - p.x) * dy - (r.y - p.y) * dx) / len;
      if (d > worst) [worst, at] = [d, k];
    }
    if (at < 0) continue;
    keep[at % n] = 1;
    work.push([i, at], [at, j]);
  }
  return ring.filter((_, i) => keep[i]);
}

/** `alpha`: the logo's, w by h. Specks (a trademark sign) build no tower. Left to right, line by line. */
export function towersOf(alpha: ArrayLike<number>, w: number, h: number, slack = 0.3): Tower[] {
  const all = ringsOf(alpha, w, h).map((ring) => ({ ring, a: area(ring) }));
  const least = w * h * 0.0024;
  const outer = all.filter((r) => r.a > 0 && r.a / 2 > least);
  const share = (ring: readonly Point[]) => thin(ring, slack).map((p) => ({ x: p.x / w, y: p.y / h }));
  const towers = outer.map(({ ring }) => {
    const wells = all.filter((r) => r.a < 0 && -r.a / 2 > least * 0.02 && inside(ring, r.ring[0].x, r.ring[0].y));
    const xs = ring.map((p) => p.x / w);
    const ys = ring.map((p) => p.y / h);
    return { rings: [share(ring), ...wells.map((r) => share(r.ring))], x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
  });
  const row = (t: Tower) => ((t.y0 + t.y1) / 2 < 0.42 ? 0 : 1);
  return towers.sort((p, q) => row(p) - row(q) || p.x0 - q.x0);
}

/** On which tower a point of the logo lies (shares), or -1. */
export function towerAt(towers: readonly Tower[], x: number, y: number): number {
  return towers.findIndex((t) => x >= t.x0 && x <= t.x1 && y >= t.y0 && y <= t.y1 && inside(t.rings[0], x, y) && !t.rings.slice(1).some((r) => inside(r, x, y)));
}
