/** How ice breaks from a blow: rays out of the point, rings across them, and the plates between. Pure. */
import { lerp, type Point } from "../kit/geometry";
import type { Box } from "./cold";

export interface CrackLine {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  w0: number;
  w1: number;
  /** How far from the blow it begins: the break runs outwards. */
  far: number;
}
export interface Shard {
  /** Corners in order. */
  corners: Point[];
  x: number;
  y: number;
  far: number;
}
export interface Break {
  lines: CrackLine[];
  shards: Shard[];
  /** Everything nearer than this is crushed. */
  crushed: number;
}

export function breakFrom(at: Point, reach: number, k: number, rng: () => number): Break {
  const n = 8 + Math.floor(rng() * 3);
  const start = rng() * Math.PI * 2;
  const JAGS = 9;
  const rays = Array.from({ length: n }, (_, i) => {
    let bend = 0;
    return {
      angle: start + ((i + (rng() - 0.5) * 0.55) / n) * Math.PI * 2,
      jags: Array.from({ length: JAGS + 1 }, (_j, j) => (j ? (bend += (rng() - 0.5) * 0.2) : 0)),
      end: reach * (0.95 + rng() * 0.5),
    };
  });
  /** On a ray, `d` px out. */
  const on = (i: number, d: number): Point => {
    const r = rays[((i % n) + n) % n];
    const j = Math.min(JAGS - 0.001, (d / (reach * 1.5)) * JAGS);
    const a = r.angle + r.jags[Math.floor(j)] + (r.jags[Math.floor(j) + 1] - r.jags[Math.floor(j)]) * (j % 1);
    return { x: at.x + Math.cos(a) * d, y: at.y + Math.sin(a) * d };
  };
  const levels = [0.13, 0.4, 0.7, 1].map((l) => rays.map(() => l * reach * (0.84 + rng() * 0.32)));
  const lines: CrackLine[] = [];
  rays.forEach((r, i) => {
    const step = 8 * k;
    for (let d = 0; d < r.end; d += step) {
      const [a, b] = [on(i, d), on(i, Math.min(r.end, d + step))];
      const w = (q: number) => (0.25 + 1.15 * (1 - q / r.end)) * k;
      lines.push({ x0: a.x, y0: a.y, x1: b.x, y1: b.y, w0: w(d), w1: w(d + step), far: d });
      // Splinters leave a ray at a sharp angle.
      if (rng() < 0.3 && d > 12 * k) {
        const [t, long] = [Math.atan2(b.y - a.y, b.x - a.x) + (rng() < 0.5 ? -1 : 1) * (0.45 + rng() * 0.4), (6 + rng() * 14) * k];
        lines.push({ x0: b.x, y0: b.y, x1: b.x + Math.cos(t) * long, y1: b.y + Math.sin(t) * long, w0: 0.6 * k, w1: 0.1, far: d + step });
      }
    }
  });
  const shards: Shard[] = [];
  const bows = levels.map(() => rays.map(() => 0.9 + rng() * 0.2));
  /** Where a ring turns between two rays. */
  const bow = (l: number, i: number): Point => {
    const [a, b] = [on(i, levels[l][i]), on(i + 1, levels[l][(i + 1) % n])];
    const q = bows[l][i];
    return { x: at.x + ((a.x + b.x) / 2 - at.x) * q * 1.04, y: at.y + ((a.y + b.y) / 2 - at.y) * q * 1.04 };
  };
  for (let l = 0; l < levels.length; l++) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const [a, m, b] = [on(i, levels[l][i]), bow(l, i), on(j, levels[l][j])];
      const far = Math.min(levels[l][i], levels[l][j]);
      lines.push({ x0: a.x, y0: a.y, x1: m.x, y1: m.y, w0: 0.8 * k, w1: 0.55 * k, far }, { x0: m.x, y0: m.y, x1: b.x, y1: b.y, w0: 0.55 * k, w1: 0.8 * k, far });
      if (!l) continue;
      const [c, o, d] = [on(j, levels[l - 1][j]), bow(l - 1, i), on(i, levels[l - 1][i])];
      const put = (corners: Point[]) => {
        const [x, y] = [corners.reduce((s, p) => s + p.x, 0) / corners.length, corners.reduce((s, p) => s + p.y, 0) / corners.length];
        shards.push({ corners, x, y, far: Math.hypot(x - at.x, y - at.y) });
      };
      // The outer ones are too wide to stay whole.
      if (l > 1 || rng() < 0.4) {
        put([d, a, m, o]);
        put([o, m, b, c]);
        lines.push({ x0: o.x, y0: o.y, x1: m.x, y1: m.y, w0: 0.7 * k, w1: 0.4 * k, far });
      } else put([d, a, m, b, c, o]);
    }
  }
  lines.sort((a, b) => a.far - b.far);
  return { lines, shards, crushed: levels[0].reduce((a, b) => a + b, 0) / n };
}

export function boxOf(corners: readonly Point[]): Box {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const p of corners) {
    b.x0 = Math.min(b.x0, p.x);
    b.y0 = Math.min(b.y0, p.y);
    b.x1 = Math.max(b.x1, p.x);
    b.y1 = Math.max(b.y1, p.y);
  }
  return b;
}
export function within(corners: readonly Point[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = corners.length - 1; i < corners.length; j = i++) {
    const [a, b] = [corners[i], corners[j]];
    if (a.y > y !== b.y > y && x < a.x + ((y - a.y) / (b.y - a.y)) * (b.x - a.x)) inside = !inside;
  }
  return inside;
}

/** One hair crack from a point: jagged, thin, mostly along `dir`. */
export function hairCrack(at: Point, dir: number, long: number, k: number, rng: () => number): CrackLine[] {
  const out: CrackLine[] = [];
  let [x, y, d, a] = [at.x, at.y, 0, dir];
  while (d < long) {
    const step = (5 + rng() * 9) * k;
    a = dir + (rng() - 0.5) * 1.1;
    const [nx, ny] = [x + Math.cos(a) * step, y + Math.sin(a) * step];
    out.push({ x0: x, y0: y, x1: nx, y1: ny, w0: (1.25 - (0.8 * d) / long) * k, w1: (1.25 - (0.8 * (d + step)) / long) * k, far: d });
    if (rng() < 0.28) out.push({ x0: nx, y0: ny, x1: nx + Math.cos(a + 0.8) * step * 0.8, y1: ny + Math.sin(a + 0.8) * step * 0.8, w0: 0.5 * k, w1: 0.1, far: d + step });
    [x, y, d] = [nx, ny, d + step];
  }
  return out;
}

/** The whole crust in `box` cut into rough plates, two or three above one another: for when all of it lets go in a row. */
export function platesOf(box: Box, size: number, rng: () => number): Shard[] {
  const [nx, ny] = [Math.max(1, Math.round((box.x1 - box.x0) / size)), Math.max(1, Math.round((box.y1 - box.y0) / (size * 1.15)))];
  const corner: Point[][] = [];
  /** Uneven, but at the box's own sides only outwards: no sliver is left standing. */
  const off = (i: number, n: number, by: number) => (i === 0 ? -rng() : i === n ? rng() : rng() - 0.5) * by;
  for (let j = 0; j <= ny; j++) {
    corner.push([]);
    for (let i = 0; i <= nx; i++) corner[j].push({ x: lerp(box.x0, box.x1, i / nx) + off(i, nx, size * 0.62), y: lerp(box.y0, box.y1, j / ny) + off(j, ny, size * 0.5) });
  }
  const out: Shard[] = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const corners = [corner[j][i], corner[j][i + 1], corner[j + 1][i + 1], corner[j + 1][i]];
      out.push({ corners, x: corners.reduce((s, p) => s + p.x / 4, 0), y: corners.reduce((s, p) => s + p.y / 4, 0), far: 60 });
    }
  }
  return out;
}
