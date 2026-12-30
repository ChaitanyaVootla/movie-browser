/** The glacier: where it stands, how it is broken into blocks, and how those move (pure). */
import { clamp, createRng, type Point } from "../kit";
import type { SurfaceScene } from "../kit/surface/measure";

/** Rest place, normal, block, px to the block's edge, 1 = front. */
export const EACH = 9;
export const MOST = 72;
/** We look at it from above on the right: what is nearer to us stands lower and more to the left. */
export const SLANT = [-0.26, 0.3] as const;
export const BACK = -120;

export interface Block {
  x: number;
  y: number;
  z: number;
  seed: number;
  /** Its corners, clockwise. */
  edge: readonly Point[];
  /** Lies under the open sky. */
  open: boolean;
  /** Off its place, turned; how fast; where it wants to be; px and radians. */
  at: number[];
  v: number[];
  to: number[];
  /** Broken loose: it falls. */
  free: boolean;
}
export interface Wall {
  blocks: Block[];
  data: Float32Array;
  list: Uint16Array;
  /** The snow line for every 1/STEPS of the width. */
  top: Float32Array;
  /** Px of a block's side. */
  size: number;
}
export const STEPS = 512;

/** Hash noise that both neighbours of an edge see alike. */
const hash = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
export function noise(x: number, y: number): number {
  const [i, j] = [Math.floor(x), Math.floor(y)];
  const [a, b] = [x - i, y - j].map((f) => f * f * (3 - 2 * f));
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
const bent = (p: Point): Point => ({
  x: p.x + (noise(p.x / 34, p.y / 34) - 0.5) * 15 + (noise(p.x / 11 + 40, p.y / 11) - 0.5) * 6,
  y: p.y + (noise(p.x / 34 + 90, p.y / 34) - 0.5) * 15 + (noise(p.x / 11, p.y / 11 + 70) - 0.5) * 6,
});

/** The line the glacier's top follows: out of the picture on the left, down to its foot before him. */
export function slope(s: SurfaceScene, x: number): number {
  if (s.phone) return s.ink.top - 74 + 52 * clamp(x / s.width, 0, 1) + 10 * Math.sin(x / 40);
  const him = Math.min(s.width, ...s.people.map((p) => p.x));
  const from = Math.min(s.ink.left + s.ink.width * 0.62, s.width * 0.3);
  const to = Math.min(s.width * 0.68, Math.max(him + 10, s.ink.left + s.ink.width + 180));
  const t = clamp((x - from) / (to - from), -0.4, 1.3);
  return s.height * (t < 0 ? 0.02 + t * 0.6 : 0.02 + 0.98 * t ** 1.25);
}

/** What of `poly` is nearer to a than to b. */
function half(poly: Point[], a: Point, b: Point, flat: number): Point[] {
  const [mx, my] = [(a.x + b.x) / 2, (a.y + b.y) / 2];
  const [nx, ny] = [b.x - a.x, (b.y - a.y) * flat];
  const side = (p: Point) => (p.x - mx) * nx + (p.y - my) * ny;
  return poly.flatMap((p, i) => {
    const q = poly[(i + 1) % poly.length];
    const [d, e] = [side(p), side(q)];
    const out = d <= 0 ? [p] : [];
    if (d <= 0 !== e <= 0) out.push({ x: p.x + ((q.x - p.x) * d) / (d - e), y: p.y + ((q.y - p.y) * d) / (d - e) });
    return out;
  });
}

export function buildWall(s: SurfaceScene, foot: number): Wall {
  const rng = createRng(20020315);
  const size = s.phone ? 62 : clamp(s.height / 540, 0.85, 1.35) * 96;
  const [sx, sy] = [size, size * 1.25];
  const flat = (sx / sy) ** 2;
  const seeds: { p: Point; in: boolean }[] = [];
  for (let j = -2; j * sy < foot + sy * 1.5; j++) for (let i = -1; i * sx < s.width + sx; i++) {
    const p = { x: (i + (j % 2 ? 0.5 : 0) + (rng() - 0.5) * 0.72) * sx, y: (j + 0.5 + (rng() - 0.5) * 0.72) * sy };
    seeds.push({ p, in: p.y > slope(s, p.x) + sy * 0.3 && p.y < foot + sy * 0.4 && p.x < s.width + sx * 0.4 });
  }
  const top = new Float32Array(STEPS).fill(1e4);
  const blocks: Block[] = [];
  const data: number[] = [];
  const list: number[] = [];
  const cut = 5;
  for (const a of seeds) {
    if (!a.in || blocks.length >= MOST) continue;
    let poly: Point[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ x: a.p.x + x * sx * 2, y: a.p.y + y * sy * 2 }));
    for (const b of seeds) if (b !== a && Math.abs(b.p.x - a.p.x) < sx * 3 && Math.abs(b.p.y - a.p.y) < sy * 3) poly = half(poly, a.p, b.p, flat);
    // Broken, not cut: every side goes its own small way, the same for both neighbours.
    const edge = poly.flatMap((p, i) => {
      const q = poly[(i + 1) % poly.length];
      const n = Math.max(1, Math.round(Math.hypot(q.x - p.x, q.y - p.y) / 11));
      return Array.from({ length: n }, (_, k) => bent({ x: p.x + ((q.x - p.x) * k) / n, y: p.y + ((q.y - p.y) * k) / n }));
    });
    const mid = { x: edge.reduce((t, p) => t + p.x, 0) / edge.length, y: edge.reduce((t, p) => t + p.y, 0) / edge.length };
    const open = seeds.some((b) => !b.in && b.p.y < a.p.y && Math.abs(b.p.x - a.p.x) < sx * 0.9 && a.p.y - b.p.y < sy * 1.6);
    // One old mass inside; only under the open sky it stands in steps.
    const z = -26 + 22 * noise(mid.x / 190, mid.y / 260) + (rng() - 0.5) * (open ? 26 : 7);
    const [ta, tb] = [(rng() - 0.5) * (open ? 0.26 : 0.1), (rng() - 0.6) * (open ? 0.2 : 0.08)];
    const front = (p: Point) => z + (p.x - mid.x) * ta + (p.y - mid.y) * tb;
    const at = blocks.length;
    blocks.push({ x: mid.x, y: mid.y, z, seed: rng(), edge, open, at: [0, 0, 0, 0, 0, 0], v: [0, 0, 0, 0, 0, 0], to: [0, 0, 0, 0, 0, 0], free: false });
    const n = edge.length;
    const face = [-ta, -tb, 1].map((v) => v / Math.hypot(ta, tb, 1));
    // The front: a broken rim, then the face.
    const first = data.length / EACH;
    const inner = edge.map((p) => {
      const l = Math.hypot(p.x - mid.x, p.y - mid.y);
      return { x: p.x - ((p.x - mid.x) / l) * cut, y: p.y - ((p.y - mid.y) / l) * cut, l };
    });
    const far = Math.min(...inner.map((p) => p.l)) * 0.8;
    for (let i = 0; i < n; i++) {
      const p = edge[i];
      const [ux, uy] = [(p.x - mid.x) / inner[i].l, (p.y - mid.y) / inner[i].l];
      const w = Math.hypot(ux * 0.75 + face[0], uy * 0.75 + face[1], face[2]);
      data.push(p.x, p.y, front(p) - cut * 0.8, (ux * 0.75 + face[0]) / w, (uy * 0.75 + face[1]) / w, face[2] / w, at, 0, 1);
      data.push(inner[i].x, inner[i].y, front(inner[i]), face[0], face[1], face[2], at, cut, 1);
    }
    data.push(mid.x, mid.y, front(mid), face[0], face[1], face[2], at, far, 1);
    for (let i = 0; i < n; i++) {
      const [a0, a1, m] = [first + i * 2, first + ((i + 1) % n) * 2, first + n * 2];
      list.push(a0, a1, a1 + 1, a0, a1 + 1, a0 + 1, a0 + 1, a1 + 1, m);
    }
    // Its sides, each with its own flat.
    for (let i = 0; i < n; i++) {
      const [p, q] = [edge[i], edge[(i + 1) % n]];
      const l = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const [nx, ny] = [(q.y - p.y) / l, (p.x - q.x) / l];
      const o = data.length / EACH;
      for (const c of [p, q]) for (const depth of [front(c) - cut * 0.8, BACK]) data.push(c.x, c.y, depth, nx, ny, 0, at, 0, 0);
      list.push(o, o + 2, o + 3, o, o + 3, o + 1);
      const [i0, i1] = [p, q].map((c) => (c.x / s.width) * (STEPS - 1));
      for (let k = Math.max(0, Math.ceil(Math.min(i0, i1))); k <= Math.min(STEPS - 1, Math.max(i0, i1)); k++) {
        const y = p.y + ((q.y - p.y) * (k - i0)) / (i1 - i0 || 1);
        top[k] = Math.min(top[k], y);
      }
    }
  }
  return { blocks, data: new Float32Array(data), list: new Uint16Array(list), top, size };
}

/** The snow line and, beside it, the same without its steps; what is lower than `foot` counts as there. */
export function browOf(w: Wall, width: number, foot: number): Float32Array {
  const reach = Math.round((w.size * 0.95 * STEPS) / width);
  const line = w.top.map((y) => Math.min(y, foot));
  const out = new Float32Array(STEPS * 2);
  for (let i = 0; i < STEPS; i++) {
    let [sum, all] = [0, 0];
    for (let k = -reach; k <= reach; k++) {
      const much = 1 + Math.cos((k / (reach + 1)) * Math.PI);
      sum += line[clamp(i + k, 0, STEPS - 1)] * much;
      all += much;
    }
    out.set([w.top[i], sum / all], i * 2);
  }
  return out;
}

/** The snow line at x, on the screen: the top's front edge. */
export const topAt = (w: Wall, width: number, x: number) => w.top[clamp(Math.round((x / width) * (STEPS - 1)), 0, STEPS - 1)];

/** One step of all; `stiff` how hard they are held. True while one moves. */
export function step(w: Wall, dt: number, stiff: number, floor: number): boolean {
  let moves = false;
  for (const b of w.blocks) {
    if (b.free) {
      if (b.at[1] + b.y > floor + w.size * 2.4) continue;
      b.v[1] += 1500 * dt;
      for (let i = 0; i < 6; i++) b.at[i] += b.v[i] * dt;
      moves = true;
      continue;
    }
    const slow = Math.exp(-9 * dt * Math.sqrt(stiff));
    let rest = 0;
    for (let i = 0; i < 6; i++) {
      b.v[i] = (b.v[i] - (b.at[i] - b.to[i]) * 150 * stiff * dt) * slow;
      b.at[i] += b.v[i] * dt;
      rest += (Math.abs(b.v[i]) * 0.1 + Math.abs(b.at[i] - b.to[i])) * (i > 2 ? 40 : 1);
    }
    if (rest > 0.12) moves = true;
    else {
      b.at = [...b.to];
      b.v.fill(0);
    }
  }
  return moves;
}

/** The block under a point of the screen, or the one nearest to it. */
export function blockAt(w: Wall, x: number, y: number): Block {
  const far = (b: Block) => Math.hypot(b.x + b.z * SLANT[0] - x, (b.y + b.z * SLANT[1] - y) * 0.8);
  return w.blocks.reduce((best, b) => (far(b) < far(best) ? b : best));
}
