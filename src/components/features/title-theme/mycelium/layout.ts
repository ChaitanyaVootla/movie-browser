/** Where it comes from and where it goes, on this still and this title (pure). Measured on /SqAZjEqqBAYvyu3KSrWq1d0QLB.jpg. */
import { clamp, smoothstep, type Point } from "../kit/geometry";
import { between, type Rng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface";
import { grow, type Web } from "./growth";

export const PICTURE = "SqAZjEqqBAYvyu3KSrWq1d0QLB";
/** The two of them. */
export const THEM: readonly (readonly [number, number])[] = [[0.41, 1], [0.42, 0.72], [0.5, 0.5], [0.52, 0.3], [0.6, 0.25], [0.63, 0.06], [0.75, 0.06], [0.78, 0.3], [0.86, 0.5], [0.87, 1]];
/** The branches on the wall of the still that ours grow out of. */
const ROOTS: readonly (readonly [number, number])[] = [[0.24, 0.4], [0.3, 0.62], [0.33, 0.43]];

export interface Letters {
  alpha: ArrayLike<number>;
  w: number;
  h: number;
}

export interface Shelf {
  /** Thread it stands on, its direction, half size, kind and seed. */
  on: number;
  turn: number;
  size: number;
  kind: number;
  seed: number;
}

export interface Place {
  k: number;
  step: number;
  web: Web;
  /** Way from the root to the farthest thread. */
  long: number;
  shelves: Shelf[];
  /** Fine white fans round the threads. */
  fans: Web;
  /** Once in a while: all over the letters. */
  bloom: Web;
  blooms: Shelf[];
}

/** Paint there (0..1), and whether an edge of a letter runs through. */
function readAt(s: SurfaceScene, l: Letters, x: number, y: number): { on: boolean; edge: boolean } {
  const at = (px: number, py: number) => {
    const [i, j] = [Math.floor(((px - s.ink.left) / s.ink.width) * l.w), Math.floor(((py - s.ink.top) / s.ink.height) * l.h)];
    return i >= 0 && j >= 0 && i < l.w && j < l.h && l.alpha[j * l.w + i] > 110;
  };
  const on = at(x, y);
  const e = s.ink.width * 0.009;
  return { on, edge: on !== at(x + e, y) || on !== at(x - e, y) || on !== at(x, y + e) || on !== at(x, y - e) };
}

const inside = (poly: readonly Point[], x: number, y: number): boolean => {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = [poly[i], poly[j]];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) odd = !odd;
  }
  return odd;
};

export function placeOf(s: SurfaceScene, letters: Letters, rng: Rng): Place {
  const { ink, still, phone } = s;
  const k = clamp(ink.width / 500, 0.62, 1.3);
  const right = ink.left + ink.width;
  const foot = ink.top + ink.height;
  const at = ([u, v]: readonly [number, number]): Point => ({ x: still.left + u * still.width, y: still.top + v * still.height });
  const all = ROOTS.map(at).filter((p) => p.x > 0 && p.x < s.width && !inside(s.people, p.x, p.y));
  const roots = phone ? [...all.map((p) => ({ x: p.x, y: Math.min(p.y, ink.top - 40 * k) })), { x: s.width + 6, y: ink.top - 20 * k }] : all.length ? all : [{ x: right + 60 * k, y: ink.top - 40 * k }];
  // Two more come from beyond the hero: over the upper edge and from below.
  if (!phone) {
    roots.push({ x: ink.left + 0.64 * ink.width, y: -6 });
    if (!inside(s.people, right + 60 * k, s.height - 30) && !inside(s.people, right + 60 * k, s.height - 130 * k)) roots.push({ x: right + 60 * k, y: s.height + 6 });
  }
  const words = s.texts.filter((r) => r.top > foot - 4);
  const shut = (x: number, y: number) => inside(s.people, x, y) || words.some((r) => y > r.top - 3 * k && y < r.top + r.height + 3 * k && x < r.left + r.width + 5 * k);

  const goals: Point[] = [];
  const add = (n: number, make: () => Point, fits: (p: Point) => boolean) => {
    for (let i = 0, tries = 0; i < n && tries < n * 60; tries++) {
      const p = make();
      if (shut(p.x, p.y) || !fits(p)) continue;
      goals.push(p);
      i++;
    }
  };
  // Along the edges of the letters, fewer towards the first word.
  const strong = (x: number) => 0.06 + 0.94 * smoothstep(ink.left + ink.width * (phone ? 0 : 0.12), right, x) ** 1.35;
  const box = () => ({ x: ink.left + rng() * ink.width, y: ink.top + rng() * ink.height });
  add(420, box, (p) => readAt(s, letters, p.x, p.y).edge && rng() < strong(p.x));
  add(70, box, (p) => rng() < strong(p.x) ** 1.6);
  // Over and under the title, thin threads far out.
  add(190, () => ({ x: ink.left + rng() * (ink.width + 90 * k), y: ink.top - rng() ** 1.6 * 95 * k }), (p) => rng() < strong(p.x));
  add(80, () => ({ x: ink.left + rng() * (ink.width + 90 * k), y: foot + rng() * 26 * k }), (p) => rng() < strong(p.x));
  // From the still to the title.
  for (const r of roots) {
    add(125, () => {
      const t = rng();
      const spread = (34 + 95 * Math.sin(t * 3.1)) * k;
      return { x: r.x + (right - 20 * k - r.x) * t + between(rng, -30, 30) * k, y: r.y + (ink.top + ink.height * 0.45 - r.y) * t + between(rng, -1, 1) * spread };
    }, (p) => p.x > 0 && p.y > 0);
  }
  const step = 5 * k;
  const web = grow({ goals, roots, step, near: 8 * k, far: 90 * k, most: 3600, least: 5, tip: 0.85 * k, thickest: 10 * k, shut }, rng);

  const over = (x: number, y: number) => readAt(s, letters, x, y).on;
  const goals3: Point[] = [];
  const starts3: Point[] = [];
  for (let tries = 0; starts3.length < 38 && tries < 2000; tries++) {
    const i = Math.floor(rng() * web.n);
    const [x, y] = [web.x[i], web.y[i]];
    if (rng() > strong(x) || starts3.some((p) => Math.hypot(p.x - x, p.y - y) < 21 * k)) continue;
    starts3.push({ x, y });
    const [a, wide, r] = [rng() * 6.28, between(rng, 0.7, 1.5), between(rng, 16, 40) * k];
    for (let j = 0; j < 150; j++) {
      const [b, d] = [a + between(rng, -1, 1) * wide, r * rng() ** 0.6];
      const p = { x: x + Math.cos(b) * d, y: y + Math.sin(b) * d };
      if (!shut(p.x, p.y) && !over(p.x, p.y)) goals3.push(p);
    }
  }
  const fans = grow({ goals: goals3, roots: starts3.length ? starts3 : roots, step: 2.6 * k, near: 2.3 * k, far: 40 * k, most: 8000, least: 2, tip: 0.26 * k, thickest: 1.2 * k, shut }, rng);

  // The great bloom begins at the threads that are there, and wants every letter.
  const goals2: Point[] = [];
  for (let tries = 0; goals2.length < 620 && tries < 30_000; tries++) {
    const p = box();
    const { on, edge } = readAt(s, letters, p.x, p.y);
    if (on || edge || rng() < 0.25) goals2.push(p);
  }
  const starts: Point[] = [];
  for (let i = 0; i < web.n; i += 23) if (web.x[i] < right + 10 * k && web.y[i] > ink.top - 12 * k) starts.push({ x: web.x[i], y: web.y[i] });
  const bloom = grow({ goals: goals2, roots: starts.length ? starts : roots, step, near: 7 * k, far: 120 * k, most: 3000, least: 3, tip: 1.4 * k, thickest: 6 * k, shut }, rng);

  /** Shelves stand in little steps, large above small, on strong threads. */
  const settle = (w: Web, many: number, least: number, large: number, fits: (i: number, turn: number, size: number) => boolean): Shelf[] => {
    const out: Shelf[] = [];
    for (let tries = 0; out.length < many && tries < 9000; tries++) {
      const i = Math.floor(rng() * w.n);
      if (w.r[i] < least * k) continue;
      if (out.some((o) => Math.hypot(w.x[o.on] - w.x[i], w.y[o.on] - w.y[i]) < (large > 26 ? 15 : 27) * k && rng() < 0.93)) continue;
      // Away from the thread, rather up and to the light.
      const p = Math.max(0, w.from[i]);
      const along = Math.atan2(w.y[i] - w.y[p], w.x[i] - w.x[p]);
      const [a, b] = [along + 1.35, along - 1.35];
      const turn = (Math.sin(a) < Math.sin(b) ? a : b) + between(rng, -0.5, 0.5);
      const size = (0.32 + 0.68 * rng() ** 1.5) * large * k * clamp(0.45 + w.r[i] / (5 * k), 0.5, 1);
      if (!fits(i, turn, size)) continue;
      out.push({ on: i, turn, size, kind: Math.floor(rng() * 5), seed: rng() });
      if (rng() < 0.6) {
        const next = Math.min(w.n - 1, i + 1 + Math.floor(rng() * 3));
        if (Math.hypot(w.x[next] - w.x[i], w.y[next] - w.y[i]) < 24 * k) out.push({ on: next, turn: turn + between(rng, -0.6, 0.6), size: size * 0.62, kind: Math.floor(rng() * 5), seed: rng() });
      }
    }
    // Those above are drawn first: they lie like roof tiles.
    return out.sort((p, q) => w.y[p.on] - w.y[q.on]);
  };
  /** They leave the letters readable: most of a shelf lies beside the paint. */
  const clear = (i: number, turn: number, size: number) => {
    if (web.x[i] < ink.left + 0.18 * ink.width) return false;
    let on = 0;
    for (let j = 0; j < 9; j++) {
      const [a, d] = [turn + ((j % 3) - 1) * 0.9, size * (0.35 + 0.45 * Math.floor(j / 3))];
      if (over(web.x[i] + Math.cos(a) * d, web.y[i] + Math.sin(a) * d)) on++;
    }
    return on <= (size < 8 * k ? 5 : 2);
  };
  const long = web.way.reduce((m, v) => Math.max(m, v), 0);
  return { k, step, web, long, fans, shelves: settle(web, 84, 1.1, 26, clear), bloom, blooms: settle(bloom, 210, 1.2, 30, () => true) };
}
