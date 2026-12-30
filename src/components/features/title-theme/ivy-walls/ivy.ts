/** Where the ivy has got to: every leaf and every stem on every wall, worked out once per layout. Pure. */
import { clamp, createRng, type Rect } from "../kit";
import { scaleAt, toScreen, type Scene } from "./layout";
import { fbm, noise } from "./noise";

export const LEAF = 12;
export const STEM = 12;
export const Block = { Far: 0, Wall: 1, Door: 2, Other: 3, Free: 4 } as const;
/** Which way a face looks: at us, to the right, to the left. */
export const Face = { Front: 0, Right: 1, Left: 2 } as const;
/** Drawn in this order, each with its stems first. `crown` and `over` lie in front of the letters. */
export const PARTS = ["far", "wallEnd", "wall", "crown", "doorEnd", "door", "otherEnd", "other", "overWall", "overDoor", "overOther"] as const;
export type Part = (typeof PARTS)[number];
export interface Span {
  start: number;
  count: number;
}
export interface Ivy {
  /** Place and size; how it is turned, lifted, rolled, folded; tile and wall, light, hue, season. */
  leaves: Float32Array;
  stems: Float32Array;
  leafSpans: Record<Part, Span>;
  stemSpans: Record<Part, Span>;
}

const TILE_COUNT = 16;

interface Wall {
  part: Part;
  block: number;
  face: number;
  /** The wall in its own two directions, world px: across (x, or z on an end) and down. */
  from: number;
  to: number;
  /** What the other direction is: z of a front, x of an end. */
  at: number;
  /** How much ivy wants to be here, about 0..1. */
  want: (x: number, y: number) => number;
  /** Size of the leaves here. */
  size: number;
  /** Space between leaves. */
  space: number;
  seed: number;
}

interface Way {
  /** Space between its leaves, 0 = bare wood, and their size. */
  every?: number;
  leaf?: number;
  dry?: boolean;
  /** Height over the wall. */
  off?: number;
  /** Forks per px. */
  forks?: number;
  /** How much it wants to keep its direction. */
  pull?: number;
  stop?: (a: number, y: number) => boolean;
}

export function growIvy(l: Scene, growth: number): Ivy {
  const rng = createRng(198663);
  const { s } = l;
  const leaves = new Map<Part, number[][]>(PARTS.map((p) => [p, []]));
  const stems = new Map<Part, number[][]>(PARTS.map((p) => [p, []]));
  const W = l.width;
  const H = l.height;
  const small = l.phone ? 1.45 : 1;
  // How much of a wall's height is in the picture; the far ones show more of it.
  let [top, bottom] = [l.top, l.bottom];

  const spot = (w: Wall, a: number, y: number, off: number): [number, number, number] =>
    w.face === Face.Front ? [a, y, w.at + off] : [w.at + (w.face === Face.Right ? off : -off), y, a];

  const leaf = (part: Part, w: Wall, a: number, y: number, size: number, turn: number, light: number, off: number, season = 0, hue?: number) => {
    const [x, yy, z] = spot(w, a, y, off);
    leaves.get(part)?.push([
      x, yy, z, size,
      turn, 0.22 + 0.62 * rng() * rng() + (w.face === Face.Front ? 0 : 0.35 * rng()), (rng() - 0.5) * 0.9, 0.35 + 0.5 * rng(),
      Math.floor(rng() * TILE_COUNT) + 16 * w.block + 128 * w.face, light, hue ?? clamp(rng() * rng() * 1.15, 0, 1), season,
    ]);
  };

  /** A stem that feels its way over the wall; with leaves left and right of it when `every` > 0. */
  const walk = (part: Part, w: Wall, a: number, y: number, dir: number, long: number, thick: number, opt: Way = {}) => {
    const step = (opt.every ? 5.4 : 8.5) * s * small;
    let next = 0;
    let side = rng() < 0.5 ? -1 : 1;
    const born = dir;
    const seed = rng() * 90;
    for (let d = 0; d < long; d += step) {
      const t = d / long;
      dir += (noise(d * 0.045 / s + seed, seed) - 0.5) * 0.62 + (born - dir) * (opt.pull ?? 0.05);
      const [b, y2] = [a + Math.sin(dir) * step, y + Math.cos(dir) * step];
      if (b < w.from + 1 || b > w.to - 1 || y2 < top - 20 || y2 > bottom + 20 || opt.stop?.(b, y2)) return;
      const [p, q] = [spot(w, a, y, opt.off ?? 0.3), spot(w, b, y2, opt.off ?? 0.3)];
      stems.get(part)?.push([...p, thick * (1 - 0.72 * t), ...q, thick * (1 - 0.72 * (t + step / long)), w.block + 16 * w.face, rng(), opt.dry ? 0 : clamp(0.2 + t, 0, 1), 0]);
      if (opt.forks && rng() < opt.forks * step) walk(part, w, b, y2, dir + (rng() < 0.5 ? -1 : 1) * (0.45 + 0.7 * rng()), long * (1 - t) * (0.3 + 0.4 * rng()), thick * (1 - 0.6 * t) * 0.62, { ...opt, forks: opt.forks * 0.7 });
      next -= step;
      if (opt.every && next <= 0) {
        const size = (opt.leaf ?? 12) * (1 - 0.68 * t) * (0.8 + 0.4 * rng());
        leaf(part, w, b, y2, size, dir + side * (0.75 + 0.45 * rng()), 0.8 + 0.3 * rng(), (opt.off ?? 0.3) + 0.8 * s, 0, 0.25 + 0.75 * t);
        side = -side;
        next = opt.every * (1 - 0.45 * t) * (0.8 + 0.4 * rng());
      }
      [a, y] = [b, y2];
    }
  };

  const field = (w: Wall, a: number, y: number) =>
    w.want(a, y) * growth + 0.95 * (fbm((a / s) * 0.026 + w.seed, (y / s) * 0.0125 + w.seed * 3, 4) - 0.5) + 0.3 * (noise((a / s) * 0.11 + w.seed, (y / s) * 0.08) - 0.5);

  const cover = (w: Wall) => {
    const list = leaves.get(w.part);
    const upper: { y: number; make: () => void }[] = [];
    // Two layers: a dark one in the depth of the thicket, the lit one over it, each leaf over the one below.
    for (const layer of [0, 1]) {
      const g = w.space * (layer ? 1 : 1.05);
      for (let y = bottom + g; y > top - g; y -= g)
        for (let a = w.from; a < w.to; a += g) {
          const [ax, ay] = [a + (rng() - 0.5) * g * 1.3, y + (rng() - 0.5) * g * 1.3];
          const f = field(w, ax, ay);
          if (ax < w.from || ax > w.to || f < 0.5 + 0.05 * rng()) continue;
          const deep = clamp((f - 0.5) * 5, 0, 1);
          if (!layer) {
            if (deep > 0.2) leaf(w.part, w, ax, ay, w.size * (0.9 + 0.5 * rng()), (rng() - 0.5) * 2.4, 0.07 + 0.11 * rng(), 0.4 * s);
            continue;
          }
          const clump = noise((ax / s) * 0.09 + 40 + w.seed, (ay / s) * 0.09);
          if (rng() < 0.12 + 0.3 * smooth(0.55, 0.3, clump)) continue;
          const light = clamp(0.06 + 1.12 * clump * clump + 0.5 * rng() * rng() + 0.22 * (1 - deep), 0.14, 1.2);
          upper.push({ y: ay + (rng() - 0.5) * 2.2 * g, make: () => leaf(w.part, w, ax, ay, w.size * (0.62 + 0.62 * rng()) * (0.75 + 0.3 * deep), (rng() - 0.5) * 1.7, light, (1.5 + 4 * clump * deep) * s) });
        }
    }
    upper.sort((p, q) => q.y - p.y).forEach((u) => u.make());
    // Shoots that have left the thicket and try the bare wall.
    const tries = Math.round(((w.to - w.from) * (bottom - top)) / (s * s * 250 * small * small));
    for (let i = 0; i < tries && list; i++) {
      const [a, y] = [w.from + rng() * (w.to - w.from), top + rng() * (bottom - top)];
      const f = field(w, a, y);
      if (f < 0.4 || f > 0.56) continue;
      const slope = field(w, a, y + 8 * s) - field(w, a, y - 8 * s);
      const down = slope < 0 ? 0 : Math.PI;
      walk(w.part, w, a, y, down + (rng() - 0.5) * 1.5, (22 + 62 * rng() * rng()) * s, 0.75 * s, { every: 5.4 * s * small, leaf: w.size * 0.82, stop: (b, v) => w.want(b, v) < -0.4 });
    }
  };

  /** Old wood: thick at the root, forking all over the concrete. */
  const wood = (w: Wall, every: number, part: Part = w.part) => {
    const span = w.to - w.from;
    const n = Math.max(1, Math.round(span / (every * s * small)));
    for (let i = 0; i < n; i++) {
      const a = w.from + ((i + 0.2 + 0.6 * rng()) / n) * span;
      const up = rng() < 0.72;
      walk(part, w, a, up ? bottom + 8 * s : top - 8 * s, (up ? Math.PI : 0) + (rng() - 0.5) * 0.7, (bottom - top) * (0.55 + 0.6 * rng()), (1.3 + 1.6 * rng() * rng()) * s, { dry: true, forks: 0.025 / (s * small), pull: 0.07 });
    }
  };

  // What is wanted where, in the hero's own px, so that the picture is composed and not only grown.
  const px = (a: number, y: number, z: number) => toScreen(l, a, y, z);
  const boxes: Rect[] = [...l.rows, l.logo];
  const near = (x: number, y: number, r: Rect, m: number) => clamp(1 - Math.hypot(Math.max(r.left - x, 0, x - r.left - r.width), Math.max(r.top - y, 0, y - r.top - r.height)) / m, 0, 1);
  const keep = (x: number, y: number) => {
    let k = 0;
    for (const b of boxes) k = Math.max(k, near(x, y, b, 34 * s));
    return k;
  };
  const hang = (x: number, depth: number, seed: number) => H * depth * (0.45 + 1.1 * noise(x * 0.011 + seed, seed));
  const front = l.front;
  const doorX = l.cam.x + l.door * scaleAt(l, front);
  const jointX = l.cam.x + l.joint * scaleAt(l, front);
  const otherX = l.cam.x + l.other * scaleAt(l, front);
  const reach = (d: number, r: number) => clamp(1 - d / r, 0, 1);

  const wall: Wall = {
    part: "wall", block: Block.Wall, face: Face.Front, from: -l.cam.x / scaleAt(l, front) - 60 * s, to: l.joint, at: front, size: 10 * s * small, space: 6.1 * s * small, seed: 3.7,
    want: (a, y) => {
      const p = px(a, y, front);
      const roof = reach(p.y, hang(p.x, 0.30, 2));
      const edge = reach(jointX - p.x, 0.10 * W) * (l.hasDoor ? 0.62 : 0.95);
      const left = reach(p.x, 30) * 0.5;
      return 0.14 + 0.9 * Math.max(roof, edge, left) - 1.6 * keep(p.x, p.y);
    },
  };
  const door: Wall = {
    part: "door", block: Block.Door, face: Face.Front, from: l.joint, to: l.door, at: front, size: 10.2 * s, space: 6.1 * s, seed: 11.3,
    want: (a, y) => {
      const p = px(a, y, front);
      return 0.26 + 0.55 * Math.max(reach(p.y, hang(p.x, 0.5, 7)), 0.95 * reach(H - p.y, hang(p.x, 0.62, 9)), 0.9 * reach(doorX - p.x, 0.055 * W)) - 1.6 * keep(p.x, p.y);
    },
  };
  const other: Wall = {
    part: "other", block: Block.Other, face: Face.Front, from: l.other, to: (W - l.cam.x) / scaleAt(l, front) + 70 * s, at: front, size: 10.2 * s * small, space: 6.1 * s * small, seed: 23.1,
    want: (a, y) => {
      const p = px(a, y, front);
      return 0.30 + 0.5 * Math.max(reach(p.y, hang(p.x, 0.62, 4)), reach(H - p.y, hang(p.x, 0.4, 5)), 0.7 * reach(p.x - otherX, 0.05 * W)) - 1.6 * keep(p.x, p.y);
    },
  };
  const end = (part: Part, block: number, face: number, at: number, seed: number): Wall => ({
    part, block, face, from: l.back, to: front, at, size: 10.5 * s * small, space: 8.6 * s * small, seed,
    want: (a, y) => {
      const p = px(at, y, a);
      return 0.26 + 0.42 * reach(front - a, 120 * s) + 0.45 * reach(y - top, 130 * s) + 0.3 * reach(bottom - y, 90 * s) - 1.6 * keep(p.x, p.y);
    },
  });
  const gapTop = l.photo.top - l.cam.y;
  const farEdge = (y: number, left: boolean) => (left ? l.gap.left + l.gap.leanL * (y - gapTop) : l.gap.right + l.gap.leanR * (y - gapTop));
  const far = (left: boolean): Wall => ({
    part: "far", block: Block.Far, face: Face.Front, from: left ? (l.joint - 30 * s) * 1.12 : l.gap.right, to: left ? l.gap.left : (l.other + 90 * s) * 1.2, at: 0, size: 8.4 * s * small, space: 5.9 * s * small, seed: left ? 31.7 : 47.9,
    want: (a, y) => {
      // It hangs a little over the edge of the gap above his head and at his feet, never beside him.
      const inside = left ? farEdge(y, true) - a : a - farEdge(y, false);
      const share = (y - gapTop) / l.photo.height;
      const over = left ? share < 0.2 || share > 0.72 : share < 0.17;
      if (inside < (over ? -1 : 8) * s) return -3;
      return 0.34 + 0.4 * reach(y + l.cam.y, 0.4 * H) + 0.25 * reach(H - l.cam.y - y, 0.25 * H) + 0.2 * reach(inside, 26 * s) - 1.6 * keep(l.cam.x + a, l.cam.y + y);
    },
  });
  [top, bottom] = [-l.cam.y, H - l.cam.y];
  for (const w of [far(true), far(false)]) {
    wood(w, 60);
    cover(w);
  }
  [top, bottom] = [l.top, l.bottom];

  const walls: [Wall, number][] = [[end("wallEnd", Block.Wall, Face.Right, l.joint, 5.9), 90], [wall, 62]];
  if (l.hasDoor) walls.push([end("doorEnd", Block.Door, Face.Right, l.door, 13.1), 90], [door, 46]);
  walls.push([end("otherEnd", Block.Other, Face.Left, l.other, 17.7), 90], [other, 50]);
  for (const [w, every] of walls) {
    wood(w, every);
    cover(w);
  }

  // A few shoots have reached the letters and lie over their corners.
  const onWall = (x: number, y: number): [number, number] => [(x - l.cam.x) / scaleAt(l, front), (y - l.cam.y) / scaleAt(l, front)];
  const { logo } = l;
  const crown: Wall = { ...wall, part: "crown", from: -1e5, to: 1e5, block: l.phone ? Block.Free : Block.Wall };
  const shoots: [number, number, number, number][] = [[1.035, 0.30, 0.10, 0.50], [1.02, 1.05, -2.2, 0.34], [-0.03, 0.62, 0.42, 0.46]];
  for (const [u, v, dir, long] of shoots) {
    const [a, y] = onWall(logo.left + u * logo.width, logo.top + v * logo.height);
    walk("crown", crown, a, y, dir, (long * logo.height) / scaleAt(l, front), 0.8 * s, { every: 5.6 * s * small, leaf: 9.6 * s * small, off: 9 * s });
  }

  /** What a whole summer adds, over everything but the lines of text. */
  const summer = (w: Wall, part: Part) => {
    const g = 9 * s * small;
    const list: { y: number; make: () => void }[] = [];
    for (let y = bottom + g; y > top - g; y -= g)
      for (let a = w.from; a < w.to; a += g) {
        const [ax, ay] = [a + (rng() - 0.5) * g, y + (rng() - 0.5) * g];
        const p = px(ax, ay, w.at);
        if (l.rows.some((r) => near(p.x, p.y, r, 16 * s) > 0)) continue;
        const f = field(w, ax, ay) + 1.6 * keep(p.x, p.y) * growth;
        if (f > 0.62 || ax < w.from) continue;
        const when = Math.max(near(p.x, p.y, logo, 24 * s) > 0 ? 0.62 + 0.14 * rng() : 0, clamp(0.04 + 0.62 * clamp((0.55 - f) / 0.75, 0, 1) + 0.12 * rng(), 0.03, 0.76));
        const light = 0.55 + 0.6 * noise(ax / s * 0.09, ay / s * 0.09 + 9);
        list.push({ y: ay + (rng() - 0.5) * 2 * g, make: () => leaf(part, w, ax, ay, w.size * (0.95 + 0.6 * rng()), (rng() - 0.5) * 1.8, light, (10 + 4 * rng()) * s, when) });
      }
    list.sort((p, q) => q.y - p.y).forEach((u) => u.make());
  };
  summer({ ...wall, block: Block.Wall }, "overWall");
  if (l.hasDoor) summer(door, "overDoor");
  summer(other, "overOther");

  const pack = (from: Map<Part, number[][]>, stride: number): [Float32Array, Record<Part, Span>] => {
    const total = PARTS.reduce((n, p) => n + (from.get(p)?.length ?? 0), 0);
    const data = new Float32Array(total * stride);
    const spans = {} as Record<Part, Span>;
    let n = 0;
    for (const p of PARTS) {
      const rows = from.get(p) ?? [];
      spans[p] = { start: n, count: rows.length };
      for (const r of rows) data.set(r, stride * n++);
    }
    return [data, spans];
  };
  const [leafData, leafSpans] = pack(leaves, LEAF);
  const [stemData, stemSpans] = pack(stems, STEM);
  return { leaves: leafData, stems: stemData, leafSpans, stemSpans };
}

const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};
