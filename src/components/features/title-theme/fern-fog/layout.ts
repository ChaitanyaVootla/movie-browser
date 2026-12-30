/** The forest left of the still: where its trunks stand and what grows at their feet. Pure; css px. */
import { clamp, type Point } from "../kit/geometry";
import { between, createRng, type Rng } from "../kit/rng";
import type { SurfaceScene } from "../kit/surface/measure";

export const PICTURE = "r2IOBOeg5wLfLtyOnT5Pur6Tl4q";
/** The young man in the still. */
export const PEOPLE: readonly (readonly [number, number])[] = [
  [0.468, 0.93], [0.45, 0.83], [0.468, 0.7], [0.462, 0.56], [0.483, 0.51], [0.485, 0.44], [0.515, 0.44], [0.52, 0.52], [0.548, 0.57], [0.548, 0.78], [0.535, 0.93],
];

/** A trunk: where, how thick, how far (1 = right before us), what makes it different, how it leans. */
export interface Trunk {
  x: number;
  r: number;
  d: number;
  seed: number;
  foot: number;
  lean: number;
}

export interface WoodScene extends SurfaceScene {
  k: number;
  /** Where the still takes over, x. */
  join: number;
  /** Where our canvas has faded out over the still, x. */
  end: number;
  /** Eye level: the ground runs back to here. */
  eye: number;
  /** Where the light comes from, above the trees. */
  sun: Point;
  area: { left: number; top: number; width: number; height: number };
  trunks: Trunk[];
}

export const MOST_TRUNKS = 34;

export function placeWood(s: SurfaceScene): WoodScene {
  const { width: W, height: H, phone } = s;
  const k = phone ? 0.72 : clamp(H / 540, 0.85, 1.5);
  const join = phone ? W : s.still.left + 0.035 * s.still.width;
  const end = phone ? W : Math.min(W, s.still.left + 0.3 * s.still.width);
  const top = phone ? Math.max(0, Math.round(s.ink.top - 150)) : 0;
  const eye = phone ? H - 74 * k : H - 78 * k;
  const area = { left: 0, top, width: Math.ceil(phone ? W : end), height: H - top };
  const rng = createRng(1983);
  const foot = (d: number) => eye + ((H + 34 * k - eye) * 1.15) / d;
  const tree = (x: number, r: number, d: number): Trunk => ({ x, r: r * k, d, seed: rng(), foot: foot(d), lean: between(rng, -0.012, 0.012) });
  const trunks: Trunk[] = phone
    ? [tree(-12 * k, 58, 1.15), tree(W + 14 * k, 50, 1.25), tree(0.2 * W, 17, 2.6), tree(0.79 * W, 15, 2.9)]
    : [tree(-0.03 * join, 74, 1.12), tree(join - 34 * k, 45, 1.5), tree(0.215 * join, 25, 2.3), tree(0.735 * join, 27, 2.2), tree(0.44 * join, 16, 3.3), tree(0.585 * join, 14, 3.7)];
  const far = phone ? [[9, 4.6, 8], [9, 8, 5]] : [[10, 5, 9.5], [15, 8.5, 5.5]];
  for (const [n, d, r] of far) {
    for (let i = 0; i < n && trunks.length < MOST_TRUNKS; i++) trunks.push(tree(((i + between(rng, 0.1, 0.9)) / n) * (join + 70 * k), r * between(rng, 0.7, 1.3), d * between(rng, 0.85, 1.2)));
  }
  trunks.sort((a, b) => a.d - b.d);
  return { ...s, k, join, end, eye, sun: phone ? { x: W * 0.72, y: s.ink.top - 420 * k } : { x: join * 1.12, y: -0.62 * H }, area, trunks };
}

export const SWORD = 0;
export const LADY = 1;
/** A bough of the big trees, hanging into the picture from above. */
export const BOUGH = 2;

export interface Frond {
  x: number;
  y: number;
  long: number;
  /** Which way it grows round its own middle: cos = to the right, sin = towards us. */
  yaw: number;
  /** From upright. */
  lean: number;
  curl: number;
  /** A young one is still rolled up: how much. */
  coil: number;
  rolled: number;
  /** 0 close and dark .. 1 further back in the mist. */
  back: number;
  kind: number;
  seed: number;
  bend: number;
  speed: number;
}

function plant(rng: Rng, x: number, y: number, n: number, long: number, back: number, kind: number): Frond[] {
  const turn = rng() * 6.28;
  return Array.from({ length: n }, (_, i) => {
    const young = i % 7 === 6;
    const coil = young ? between(rng, 7, 10) : 0;
    return {
      x: x + between(rng, -0.05, 0.05) * long, y: y + between(rng, -4, 4), long: long * between(rng, 0.66, 1.16) * (young ? 0.62 : 1),
      yaw: turn + ((i + between(rng, -0.35, 0.35)) / n) * 6.283, lean: young ? between(rng, 0.02, 0.25) : between(rng, 0.12, 0.6),
      curl: young ? 0.2 : between(rng, 0.6, 1.65), coil, rolled: coil, back, kind, seed: rng(), bend: 0, speed: 0,
    };
  });
}

/** Everything that grows, the farthest first. */
export function growthOf(s: WoodScene): Frond[] {
  const rng = createRng(77);
  const { width: W, height: H, k, join } = s;
  // x, y, how many fronds, how long, how far back, which fern.
  const spots: [number, number, number, number, number, number][] = s.phone
    ? [
        [0.3 * W, H - 34 * k, 9, 74, 0.9, SWORD], [0.7 * W, H - 36 * k, 9, 78, 0.85, LADY],
        [0.09 * W, H - 16 * k, 11, 150, 0.4, SWORD], [0.92 * W, H - 14 * k, 11, 156, 0.4, LADY], [0.5 * W, H + 6 * k, 11, 104, 0.3, SWORD],
        [-0.02 * W, H + 8 * k, 11, 210, 0, LADY], [1.03 * W, H + 6 * k, 11, 200, 0.05, SWORD],
      ]
    : [
        [0.3 * join, H - 52 * k, 9, 66, 1, SWORD], [0.63 * join, H - 54 * k, 10, 74, 1, LADY], [0.86 * join, H - 50 * k, 9, 84, 0.9, SWORD], [0.5 * join, H - 46 * k, 9, 78, 0.9, SWORD],
        [0.12 * join, H - 36 * k, 11, 128, 0.66, LADY], [0.75 * join, H - 34 * k, 12, 138, 0.62, SWORD], [join + 62 * k, H - 38 * k, 11, 112, 0.72, LADY],
        [0.4 * join, H - 14 * k, 12, 138, 0.42, LADY], [0.93 * join, H - 12 * k, 13, 196, 0.32, LADY], [join + 128 * k, H - 8 * k, 11, 138, 0.4, SWORD],
        [-0.02 * join, H - 6 * k, 13, 268, 0.1, SWORD], [0.62 * join, H + 10 * k, 12, 172, 0.16, SWORD], [0.24 * join, H + 20 * k, 11, 168, 0.06, LADY], [join - 6 * k, H + 22 * k, 13, 250, 0, SWORD],
      ];
  const ferns = spots.flatMap(([x, y, n, long, back, kind]) => plant(rng, x, y, n, long * k, back, kind).sort((a, b) => Math.sin(a.yaw) - Math.sin(b.yaw)));
  // Boughs: in the still's upper corner the trees hang full of them.
  const boughs: Frond[] = [];
  const hung: [number, number, number][] = s.phone ? [] : [[0.045, 0.02, 0.3], [0.2, -0.05, 0.75], [0.7, -0.04, 0.7], [0.9, 0.0, 0.25], [0.99, 0.1, 0.15], [0.09, 0.13, 0.2]];
  for (const [u, v, back] of hung) for (let i = 0; i < 7; i++) {
    const right = rng() < (u < 0.1 ? 0.95 : u > 0.85 ? 0.2 : 0.5);
    boughs.push({
      x: u * join + between(rng, -26, 26) * k, y: v * H + between(rng, -20, 26) * k, long: between(rng, 62, 132) * k * (1 - 0.35 * back), yaw: (right ? 0 : Math.PI) + between(rng, -0.7, 0.7),
      lean: between(rng, 1.25, 1.75), curl: between(rng, 0.35, 0.95), coil: 0, rolled: 0, back, kind: BOUGH, seed: rng(), bend: 0, speed: 0,
    });
  }
  return [...boughs.sort((a, b) => b.back - a.back), ...ferns];
}
