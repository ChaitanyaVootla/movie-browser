/**
 * What is far too big for the case: two wings of gold feathers. They come up shut like a fan, open over the whole picture, beat, and go back.
 * Pure: writes one row of numbers per feather, back to front.
 */
import { clamp, createRng, smoothstep } from "../kit";
import type { V3 } from "./vec";

export const FEATHER_FLOATS = 12;
export interface WingPose {
  /** Out of the case: 0 = nothing to see, 1 = all of it above the rim. */
  rise: number;
  /** The arm: 0 = folded upwards, 1 = stretched out. */
  open: number;
  /** The fan of feathers, 0..1. */
  fan: number;
  /** The beat: 1 = raised, -1 = pressed down; and how fast it moves (per second), which bends the feathers. */
  beat: number;
  rush: number;
}
export const foldedWings = (): WingPose => ({ rise: 0, open: 0, fan: 0, beat: 0, rush: 0 });
export interface WingPlace {
  /** Middle of the case at the rim, world. */
  root: V3;
  unit: number;
  /** Room to the left and right of it and above it, px. */
  left: number;
  right: number;
  up: number;
}

interface Row {
  /** Where on the arm (0 shoulder, 1 elbow, 2 wrist, 3 hand's end) the row begins and ends, inner to outer. */
  from: number;
  to: number;
  count: number;
  /** Length at the inner and outer end, share of the wing's reach; width as a share of the length. */
  long: readonly [number, number];
  wide: number;
  /** Way when spread, inner to outer (0 = straight out, up is positive), radians. */
  way: readonly [number, number];
  /** 0 = far back, 1 = on top. */
  layer: number;
  tone: number;
}
const ROWS: readonly Row[] = [
  { from: 2.05, to: 3, count: 11, long: [0.52, 0.6], wide: 0.062, way: [-0.98, 0.3], layer: 0, tone: 1 },
  { from: 0.35, to: 2.02, count: 16, long: [0.4, 0.5], wide: 0.075, way: [-0.96, -1.08], layer: 0.12, tone: 0.92 },
  { from: 2, to: 2.96, count: 12, long: [0.27, 0.32], wide: 0.085, way: [-0.86, 0.34], layer: 0.4, tone: 0.86 },
  { from: 0.25, to: 2.05, count: 19, long: [0.22, 0.27], wide: 0.1, way: [-0.95, -1], layer: 0.5, tone: 0.8 },
  { from: 0.15, to: 2.9, count: 30, long: [0.13, 0.15], wide: 0.13, way: [-0.95, 0.1], layer: 0.75, tone: 0.74 },
  { from: 0.05, to: 2.98, count: 38, long: [0.07, 0.075], wide: 0.2, way: [-0.9, 0.35], layer: 1, tone: 0.68 },
];
export const FEATHERS = ROWS.reduce((n, r) => n + r.count, 0) * 2;

const seeds = (() => {
  const rng = createRng(77);
  return Float32Array.from({ length: FEATHERS * 2 }, () => rng());
})();
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The arm's four joints, in shares of the reach, for the right wing (x outwards, y up). */
export function arm(p: WingPose): readonly [number, number][] {
  const o = smoothstep(0, 1, p.open);
  const lift = p.beat;
  const angles = [mix(1.5, 1.0, o) + lift * 0.2 * o, mix(1.45, 0.78, o) + lift * 0.3 * o, mix(1.38, 0.1, o) + lift * 0.42 * o];
  const small = mix(0.42, 1, smoothstep(0, 0.9, p.open));
  const long = [0.25 * small, 0.3 * small, 0.2 * small];
  const joints: [number, number][] = [[0.02, 0]];
  angles.forEach((a, i) => joints.push([joints[i][0] + Math.cos(a) * long[i], joints[i][1] + Math.sin(a) * long[i]]));
  return joints;
}

/** Fills `out` (FEATHERS rows of root xyz, length, way, width, bend, tone, seed, layer, seen, spare); returns how many to draw. */
export function layFeathers(p: WingPose, at: WingPlace, out: Float32Array): number {
  if (p.rise <= 0.002) return 0;
  const joints = arm(p);
  const seen = smoothstep(0, 0.12, p.rise);
  let n = 0;
  // Both as long as the wider side has room for: near the edge of the picture one of them leaves it.
  const reach = Math.max(at.left, at.right) * 0.98;
  for (const right of [false, true]) {
    const m = right ? 1 : -1;
    const tall = Math.min(1, (at.up * 1.62) / reach);
    const sink = (1 - smoothstep(0, 1, p.rise)) * reach * 0.72;
    // Shut, it is no wider than the case it comes out of.
    const narrow = mix(Math.min(1, (3.4 * at.unit) / (0.12 * reach)), 1, smoothstep(0.05, 0.55, p.open));
    ROWS.forEach((row, r) => {
      for (let i = 0; i < row.count; i++) {
        // The outermost lies furthest back.
        const s = 1 - i / (row.count - 1);
        const seed = seeds[(n * 2) % seeds.length];
        const loose = seeds[(n * 2 + 1) % seeds.length] - 0.5;
        const along = clamp(mix(row.from, row.to, s), 0, 2.9999);
        const j = Math.floor(along);
        const f = along - j;
        const x = mix(joints[j][0], joints[j + 1][0], f);
        const y = mix(joints[j][1], joints[j + 1][1], f);
        // The fan opens from the inside out, one feather after the other.
        const turn = smoothstep(s * 0.45, s * 0.45 + 0.55, p.fan);
        const spread = mix(row.way[0], row.way[1], s ** 1.15) + p.beat * (0.03 + 0.47 * (along / 3));
        const shut = 1.5 - 0.14 * s + loose * 0.06;
        const way = mix(shut, spread * mix(1, tall, 0.35), turn) + loose * 0.07;
        const long = mix(row.long[0], row.long[1], s) * reach * (0.94 + 0.12 * seed) * mix(0.7, 1, turn);
        const bend = (-p.rush * 0.16 * (0.4 + along / 3) + 0.16 * turn + loose * 0.12) * (row.layer < 0.3 ? 1 : 0.5);
        const o = n * FEATHER_FLOATS;
        out[o] = at.root[0] + m * x * reach * narrow;
        out[o + 1] = at.root[1] + y * reach * tall - sink;
        out[o + 2] = at.root[2] - 0.5 * at.unit;
        out[o + 3] = long;
        out[o + 4] = right ? way : Math.PI - way;
        out[o + 5] = long * row.wide * mix(0.6, 1, turn) * m;
        out[o + 6] = bend * m;
        out[o + 7] = row.tone * (0.85 + 0.3 * seed);
        out[o + 8] = seed;
        out[o + 9] = r / ROWS.length;
        out[o + 10] = seen;
        out[o + 11] = 0;
        n++;
      }
    });
  }
  return n;
}
