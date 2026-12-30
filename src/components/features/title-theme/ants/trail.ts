/** The road the ants walk: up the first letter's side, over the letter tops, up a root into the nest. Pure, px. */
import { clamp, lerp, type Point, type Rect } from "../kit";

export interface Trail {
  /** One point per px of road. */
  x: Float32Array;
  y: Float32Array;
  length: number;
  /** Where the road leaves the letters for the root. */
  root: number;
}
export interface RootShape {
  /** Middle line, from the tip (on the letter) to the top. */
  line: Point[];
  /** Half thickness at the tip and at the top. */
  thin: number;
  thick: number;
}

/** Letter tops as a small body feels them: a disc of radius `r` rolled over them (narrow gaps are stepped across, wide ones dipped into). */
export function walkable(tops: ArrayLike<number>, r: number, floor: number): Float32Array {
  const n = tops.length;
  const reach = Math.floor(r);
  const drop = Array.from({ length: reach * 2 + 1 }, (_, i) => Math.sqrt(Math.max(0, r * r - (i - reach) ** 2)));
  const top = (i: number) => (i < 0 || i >= n || !Number.isFinite(tops[i]) ? floor : tops[i]);
  const centre = new Float32Array(n + reach * 2);
  for (let i = 0; i < centre.length; i++) {
    let c = Infinity;
    for (let d = 0; d < drop.length; d++) c = Math.min(c, top(i - reach + d - reach) - drop[d]);
    centre[i] = c;
  }
  return Float32Array.from({ length: n }, (_, i) => {
    let y = -Infinity;
    for (let d = 0; d < drop.length; d++) y = Math.max(y, centre[i + d] + drop[d]);
    return Math.min(y, floor);
  });
}

/** A root strand that comes down out of the dark and lies with its tip on the last letter. `k` = scale, `room` = px to the hero's edge. */
export function rootShape(right: number, top: number, k: number, room: number, thick: number): RootShape {
  const side = Math.min(k, room / 92);
  const knots: [number, number][] = [[-34, -1], [-12, -4], [6, -13], [24, -44], [31, -76], [52, -108], [60, -136], [84, -178]];
  const at = knots.map(([x, y]) => ({ x: right + x * (x > 0 ? side : k), y: top + y * k }));
  const line: Point[] = [];
  for (let i = 0; i < at.length - 1; i++) {
    const [a, b, c, d] = [at[Math.max(0, i - 1)], at[i], at[i + 1], at[Math.min(at.length - 1, i + 2)]];
    for (let j = 0; j < 8; j++) line.push({ x: spline(a.x, b.x, c.x, d.x, j / 8), y: spline(a.y, b.y, c.y, d.y, j / 8) });
  }
  line.push(at[at.length - 1]);
  return { line, thin: thick * 0.22, thick };
}
const spline = (a: number, b: number, c: number, d: number, t: number) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3);
export const rootRadius = (r: RootShape, u: number) => lerp(r.thin, r.thick, clamp(u, 0, 1) ** 0.6);

/** The upper left side of the root, tip first. */
export function rootBack(r: RootShape): Point[] {
  const n = r.line.length;
  return r.line.map((p, i) => {
    const [a, b] = [r.line[Math.max(0, i - 1)], r.line[Math.min(n - 1, i + 1)]];
    const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const w = rootRadius(r, i / (n - 1)) * 0.8;
    return { x: p.x + ((b.y - a.y) / len) * w, y: p.y - ((b.x - a.x) / len) * w };
  });
}

/** Joins the letters and the root into one road. Without readable letters: straight over the logo's box. */
export function buildTrail(ink: Rect, tops: Float32Array | null, root: RootShape, body: number): Trail {
  const pts: Point[] = [];
  const back = rootBack(root);
  if (tops && tops.length > 8) {
    const scale = ink.width / tops.length;
    const line = walkable(tops, body * 0.75, ink.height * 0.97);
    for (let i = 0; i < line.length; i++) {
      const x = ink.left + i * scale;
      if (x >= back[0].x) break;
      if (pts.length || Number.isFinite(tops[i])) pts.push({ x, y: ink.top + line[i] });
    }
  } else pts.push({ x: ink.left, y: ink.top + ink.height }, { x: ink.left + 4, y: ink.top + ink.height * 0.1 });
  const letters = polyLength([...pts, back[0]]);
  pts.push(...back);
  const { x, y } = everyPixel(pts);
  return { x: soften(x, 4), y: soften(y, 4), length: x.length - 1, root: Math.min(letters, x.length - 1) };
}
const polyLength = (p: Point[]) => p.slice(1).reduce((n, q, i) => n + Math.hypot(q.x - p[i].x, q.y - p[i].y), 0);
function everyPixel(p: Point[]): { x: Float32Array; y: Float32Array } {
  const xs: number[] = [p[0].x];
  const ys: number[] = [p[0].y];
  let left = 1;
  for (let i = 1; i < p.length; i++) {
    const [dx, dy] = [p[i].x - p[i - 1].x, p[i].y - p[i - 1].y];
    const len = Math.hypot(dx, dy);
    let at = left;
    for (; at <= len; at++) {
      xs.push(p[i - 1].x + (dx * at) / len);
      ys.push(p[i - 1].y + (dy * at) / len);
    }
    left = at - len;
  }
  return { x: Float32Array.from(xs), y: Float32Array.from(ys) };
}
function soften(v: Float32Array, r: number): Float32Array {
  return v.map((_, i) => {
    const k = Math.min(r, i, v.length - 1 - i);
    let sum = 0;
    for (let d = -k; d <= k; d++) sum += v[i + d];
    return sum / (k * 2 + 1);
  });
}

export function trailAt(t: Trail, s: number): Point {
  const c = clamp(s, 0, t.length);
  const i = Math.min(t.length - 1, Math.floor(c));
  return { x: lerp(t.x[i], t.x[i + 1], c - i), y: lerp(t.y[i], t.y[i + 1], c - i) };
}
export interface Stance extends Point {
  /** Direction of the road under it, radians. */
  angle: number;
}
/** How a body of length `body` stands at `s`: on two feet positions, lifted clear of a corner between them. */
export function stanceAt(t: Trail, s: number, body: number): Stance {
  const h = body * 0.26;
  const [a, b] = [trailAt(t, clamp(s - h, 0, t.length - 1)), trailAt(t, clamp(s + h, 1, t.length))];
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const [nx, ny] = [Math.sin(angle), -Math.cos(angle)];
  let lift = 0;
  for (const k of [-0.6, -0.3, 0, 0.3, 0.6]) {
    const p = trailAt(t, s + k * h);
    lift = Math.max(lift, (p.x - a.x) * nx + (p.y - a.y) * ny);
  }
  return { x: (a.x + b.x) / 2 + nx * lift, y: (a.y + b.y) / 2 + ny * lift, angle };
}
/** The place on the letters nearest to a point. */
export function nearestOnTrail(t: Trail, p: Point): { s: number; d: number } {
  let [s, d] = [0, Infinity];
  for (let i = 0; i <= t.length; i += 3) {
    const e = Math.hypot(t.x[i] - p.x, t.y[i] - p.y);
    if (e < d) [s, d] = [i, e];
  }
  return { s, d };
}
