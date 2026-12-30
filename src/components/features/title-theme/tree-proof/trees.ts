/**
 * Pure: the ten trees with ten points in which no point has just two lines (there are exactly ten), drawn in a hand of our
 * own; where on the board there is room for them; and what a line drawn by the hand is taken up as.
 */
import { clamp, type Point, type Rect } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";

/** Ends at each inner point, from left to right; the tenth tree is a star of three. */
const ROWS: readonly (readonly number[])[] = [[9], [2, 6], [3, 5], [4, 4], [2, 1, 4], [3, 1, 3], [2, 2, 3], [2, 3, 2], [2, 1, 1, 2]];
export const TREES = ROWS.length + 1;
/** A tree is at most this much as high as it is wide. */
export const FLAT = 0.84;

export type Line = readonly [from: Point, to: Point];

const fan = (middle: number, k: number, gap: number) => Array.from({ length: k }, (_, i) => middle + (i - (k - 1) / 2) * gap);

/** Its lines in shares of its half width, the inner ones first: that is how it is worked out. */
export function drawTree(kind: number, rng: Rng): Line[] {
  const inner: Point[] = [];
  const outer: [number, Point][] = [];
  const spokes: [number, number][] = [];
  const end = (i: number, angle: number, far: number) => {
    const [a, r] = [angle + between(rng, -0.09, 0.09), far * between(rng, 0.88, 1.1)];
    outer.push([i, { x: inner[i].x + Math.cos(a) * r, y: inner[i].y + Math.sin(a) * r }]);
  };
  if (kind >= ROWS.length) {
    inner.push({ x: 0, y: 0 });
    fan(-Math.PI / 2, 3, (Math.PI * 2) / 3).forEach((a, k) => {
      inner.push({ x: Math.cos(a) * 0.5, y: Math.sin(a) * 0.5 });
      spokes.push([0, k + 1]);
      for (const b of fan(a, 2, 1.25)) end(k + 1, b, 0.46);
    });
  } else {
    const row = ROWS[kind];
    const n = row.length;
    const step = [0, 0, 0.66, 0.56, 0.5][n];
    row.forEach((_, i) => {
      inner.push({ x: (i - (n - 1) / 2) * step, y: (i % 2 ? 0.07 : -0.07) * (n > 1 ? 1 : 0) });
      if (i) spokes.push([i - 1, i]);
    });
    row.forEach((k, i) => {
      if (n === 1) for (const a of fan(0.2, k, (Math.PI * 2) / k)) end(i, a, 0.8);
      else if (i === 0 || i === n - 1) for (const a of fan(i ? 0 : Math.PI, k, Math.min(1.15, 4.9 / Math.max(1, k - 1)))) end(i, a, 0.5);
      else {
        const up = i % 2 ? Math.ceil(k / 2) : Math.floor(k / 2);
        for (const a of fan(-Math.PI / 2, up, 0.8)) end(i, a, 0.5);
        for (const a of fan(Math.PI / 2, k - up, 0.8)) end(i, a, 0.5);
      }
    });
  }
  const lean = between(rng, -0.22, 0.22);
  const turn = (p: Point): Point => ({ x: p.x * Math.cos(lean) - p.y * Math.sin(lean), y: p.x * Math.sin(lean) + p.y * Math.cos(lean) });
  const raw = [...spokes.map(([a, b]) => [turn(inner[a]), turn(inner[b])]), ...outer.map(([i, p]) => [turn(inner[i]), turn(p)])];
  const all = raw.flat();
  const [x0, x1] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))];
  const [y0, y1] = [Math.min(...all.map((p) => p.y)), Math.max(...all.map((p) => p.y))];
  const size = Math.max((x1 - x0) / 2, (y1 - y0) / 2 / FLAT);
  const fit = (p: Point): Point => ({ x: (p.x - (x0 + x1) / 2) / size, y: (p.y - (y0 + y1) / 2) / size });
  return raw.map(([a, b]) => [fit(a), fit(b)]);
}

export interface Home extends Point {
  /** Half as wide as a tree there, css px. */
  r: number;
}

/** Distance from a point to a box, px. */
export const toBox = (b: Rect, x: number, y: number): number => Math.hypot(Math.max(b.left - x, 0, x - b.left - b.width), Math.max(b.top - y, 0, y - b.top - b.height));

/** The largest free places first; nothing overlaps. `free`: how far it is from a point to anything that is in the way. */
export function homesOf(area: Rect, free: (x: number, y: number) => number, least: number, most: number, count: number): Home[] {
  const homes: Home[] = [];
  const step = 12;
  while (homes.length < count) {
    let best: Home = { x: 0, y: 0, r: 0 };
    let bestScore = 0;
    for (let y = area.top + least * FLAT; y < area.top + area.height - least * FLAT; y += step) {
      for (let x = area.left + least; x < area.left + area.width - least; x += step) {
        const edge = Math.min(x - area.left, area.left + area.width - x, (y - area.top) / FLAT, (area.top + area.height - y) / FLAT);
        const r = Math.min(most, edge, free(x, y), ...homes.map((h) => Math.hypot(h.x - x, (h.y - y) / FLAT) - h.r));
        // Of two equally large ones the one farther up and to the right is nearer to him.
        const score = r + (x - area.left) * 0.004 - y * 0.006;
        if (r > least && score > bestScore) [best, bestScore] = [{ x, y, r }, score];
      }
    }
    if (!best.r) break;
    homes.push({ ...best, r: best.r * 0.93 });
  }
  return homes;
}

/** The corners of a drawn line: what is left when everything nearer than `slack` to the straight way is dropped. */
export function cornersOf(path: readonly Point[], slack: number): Point[] {
  if (path.length < 3) return [...path];
  const [a, b] = [path[0], path[path.length - 1]];
  const long = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  let [at, far] = [0, 0];
  path.forEach((p, i) => {
    const d = long < 2 ? Math.hypot(p.x - a.x, p.y - a.y) : Math.abs((b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x)) / long;
    if (d > far) [at, far] = [i, d];
  });
  if (far < slack) return [a, b];
  return [...cornersOf(path.slice(0, at + 1), slack).slice(0, -1), ...cornersOf(path.slice(at), slack)];
}

/** Points on a long straight way, so that something can grow there. */
export function withKnots(trunk: readonly Point[], most: number): Point[] {
  return trunk.flatMap((p, i) => {
    const q = trunk[i - 1];
    if (!q) return [p];
    const n = Math.max(1, Math.round(Math.hypot(p.x - q.x, p.y - q.y) / most));
    return Array.from({ length: n }, (_, k) => ({ x: q.x + ((p.x - q.x) * (k + 1)) / n, y: q.y + ((p.y - q.y) * (k + 1)) / n }));
  });
}

/** The lines that make a tree of a trunk: ends on every corner, on its free side, more at both ends. */
export function branchOut(trunk: readonly Point[], arm: number, rng: Rng, ok: (p: Point) => boolean): Line[] {
  const lines: Line[] = [];
  const last = trunk.length - 1;
  trunk.forEach((p, i) => {
    const away = (q: Point) => Math.atan2(p.y - q.y, p.x - q.x);
    const [before, after] = [trunk[i - 1], trunk[i + 1]];
    let middle = away(before ?? after);
    if (before && after) {
      const [a, b] = [away(before), away(after)];
      const out = { x: Math.cos(a) + Math.cos(b), y: Math.sin(a) + Math.sin(b) };
      // On a corner outwards; where the way is straight by turns up and down.
      middle = Math.hypot(out.x, out.y) > 0.5 ? Math.atan2(out.y, out.x) : b + (i % 2 ? Math.PI / 2 : -Math.PI / 2);
    }
    for (const angle of fan(middle, i === 0 || i === last ? 3 : 1, 0.85)) {
      const [t, r] = [angle + between(rng, -0.12, 0.12), arm * between(rng, 0.85, 1.15)];
      const to = { x: p.x + Math.cos(t) * r, y: p.y + Math.sin(t) * r };
      if (ok(to)) lines.push([p, to]);
    }
  });
  return lines;
}

/** A line as a hand draws it: not quite straight. */
export function byHand([a, b]: Line, rng: Rng): Point[] {
  const long = Math.hypot(b.x - a.x, b.y - a.y);
  const n = clamp(Math.round(long / 9), 2, 28);
  const [bow, shake] = [between(rng, -0.035, 0.035) * Math.min(long, 130), between(rng, 0.2, 0.55)];
  const [nx, ny] = [-(b.y - a.y) / (long || 1), (b.x - a.x) / (long || 1)];
  const w = between(rng, 0, 6);
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n;
    const off = 4 * bow * t * (1 - t) + shake * Math.sin(w + i * 1.7) * Math.min(1, 4 * t * (1 - t));
    return { x: a.x + (b.x - a.x) * t + nx * off, y: a.y + (b.y - a.y) * t + ny * off };
  });
}
