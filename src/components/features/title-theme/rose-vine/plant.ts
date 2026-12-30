/** The plant at rest: every stem as a line of points, every flower, leaf and thorn in its place on it. Pure, the same for the same seed. */
import { clamp, createRng, lerp } from "../kit";
import type { Scene, Turnout } from "./layout";
import { petalsOf, type Petal } from "./rose";
import { cross, plus, size, sub, unit, type Vec3 } from "./turn";
import { NODES } from "./wood.glsl";

export interface Line {
  points: Vec3[];
  radius: number[];
  /** 0 old wood, 1 green. */
  young: number;
}
export interface Shoot extends Line {
  /** Where on the main stem it starts (0..1). */
  at: number;
  flower: number;
}
export interface Flower {
  kind: Turnout;
  shoot: number;
  size: number;
  look: Vec3;
  petals: Petal[];
  /** How far it is open at rest. */
  open: number;
}
export interface Leaflet {
  /** Along the stalk 0..1, its direction and where its face looks, both in the plant's space. */
  along: number;
  way: Vec3;
  front: Vec3;
  length: number;
  width: number;
  bend: number;
  fold: number;
  seed: number;
  red: number;
}
export interface Spray extends Line {
  on: number;
  at: number;
  leaves: Leaflet[];
}
export interface Thorn {
  /** -1 the main stem, else the shoot. */
  on: number;
  at: number;
  side: number;
  size: number;
  hook: number;
}
export interface Plant {
  stem: Line;
  shoots: Shoot[];
  flowers: Flower[];
  sprays: Spray[];
  thorns: Thorn[];
}

/** A smooth way through the given points, `n` of them at even distances. */
export function smooth(ctrl: readonly (readonly number[])[], n: number): number[][] {
  const fine: number[][] = [];
  const P = (i: number) => ctrl[clamp(i, 0, ctrl.length - 1)];
  for (let i = 0; i < ctrl.length - 1; i++) {
    for (let j = 0; j < 24; j++) {
      const t = j / 24;
      fine.push(P(i).map((_, c) => 0.5 * (2 * P(i)[c] + (P(i + 1)[c] - P(i - 1)[c]) * t + (2 * P(i - 1)[c] - 5 * P(i)[c] + 4 * P(i + 1)[c] - P(i + 2)[c]) * t * t + (3 * P(i)[c] - P(i - 1)[c] - 3 * P(i + 1)[c] + P(i + 2)[c]) * t * t * t)));
    }
  }
  fine.push([...ctrl[ctrl.length - 1]]);
  const run = [0];
  for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1], fine[i][2] - fine[i - 1][2]));
  const total = run[run.length - 1];
  const out: number[][] = [];
  for (let i = 0, j = 0; i < n; i++) {
    const want = (total * i) / (n - 1);
    while (j < run.length - 2 && run[j + 1] < want) j++;
    const t = clamp((want - run[j]) / (run[j + 1] - run[j] || 1), 0, 1);
    out.push(fine[j].map((v, c) => v + (fine[j + 1][c] - v) * t));
  }
  return out;
}

/** Turns a place counted in given points into a share of the smooth line's length. */
export function shares(ctrl: readonly (readonly number[])[]): (x: number) => number {
  const line = smooth(ctrl, 400);
  const near = (c: readonly number[]) => {
    let [best, far] = [0, Infinity];
    line.forEach((p, i) => {
      const d = Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]);
      if (d < far) [best, far] = [i / (line.length - 1), d];
    });
    return best;
  };
  const at = ctrl.map(near);
  return (x) => {
    const i = clamp(Math.floor(x), 0, at.length - 2);
    return lerp(at[i], at[i + 1], x - i);
  };
}

/** The point at the share `t` of a line. */
export function pointOn(points: readonly Vec3[], t: number): Vec3 {
  const x = clamp(t, 0, 1) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(x));
  const f = x - i;
  const [a, b] = [points[i], points[i + 1]];
  return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
}
export function wayOn(points: readonly Vec3[], t: number): Vec3 {
  const x = clamp(t, 0, 1) * (points.length - 1);
  const i = Math.min(points.length - 2, Math.floor(x));
  return unit(sub(points[i + 1], points[i]));
}

const FULL: Record<Turnout, { petals: number; open: number }> = {
  bloom: { petals: 30, open: 0.98 },
  half: { petals: 26, open: 0.55 },
  bud: { petals: 20, open: 0.1 },
};
export const SHOOT_POINTS = 10;
export const STALK_POINTS = 6;

export function growPlant(l: Scene, seed: number): Plant {
  const rng = createRng(seed);
  const j = () => rng() * 2 - 1;
  const { k } = l;
  // Where the plan says "at the third point": as a share of the length.
  const share = shares(l.stem.map(([x, y, z]) => [x, y, z]));
  const place = (x: number, y: number, z: number): Vec3 => [l.ink.left + x * k, -(l.ink.top + y * k), z * k];
  const main = smooth(l.stem.map(([x, y, z, r]) => [...place(x, y, z), r * k]), NODES);
  const stem: Line = { points: main.map((p) => [p[0], p[1], p[2]]), radius: main.map((p, i) => p[3] * (1 + 0.05 * Math.sin(i * 1.7) + 0.04 * j())), young: 0 };
  // The wood swells where something grows out of it.
  for (const s of l.shoots) {
    const at = share(s.at) * (NODES - 1);
    for (let i = 0; i < NODES; i++) stem.radius[i] *= 1 + 0.32 * Math.exp(-(((i - at) / 0.9) ** 2)) * (s.at < l.stem.length - 1 ? 1 : 0);
  }

  const shoots: Shoot[] = [];
  const flowers: Flower[] = [];
  l.shoots.forEach((s, n) => {
    const from = pointOn(stem.points, share(s.at));
    const thick = clamp((s.size / 96) * 5.8, 1.9, 5.4) * k * (l.phone ? 1.15 : 1);
    const ctrl = [[0, 0, 0], ...s.way].map(([x, y, z]) => [from[0] + x * k, from[1] - y * k, from[2] + z * k]);
    const line = smooth(ctrl, SHOOT_POINTS);
    // Under the flower the stem widens into the hip.
    const hip = (s.size * k) * (s.flower === "bud" ? 0.17 : 0.1);
    shoots.push({ at: share(s.at), flower: n, young: 0.55 + 0.4 * (1 - s.size / 100), points: line.map((p) => [p[0], p[1], p[2]]), radius: line.map((_, i) => {
      const t = i / (SHOOT_POINTS - 1);
      return Math.max(lerp(thick, thick * 0.72, t), hip * clamp((t - 0.82) / 0.18, 0, 1) ** 0.6);
    }) });
    flowers.push({ kind: s.flower, shoot: n, size: s.size * k, look: unit(s.look as Vec3), petals: petalsOf(FULL[s.flower].petals, rng), open: FULL[s.flower].open + 0.03 * j() });
  });

  const sprays: Spray[] = l.sprays.map((s) => {
    const host = s.on < 0 ? stem.points : shoots[s.on].points;
    const at = s.on < 0 ? share(s.at) : s.at;
    const from = pointOn(host, at);
    const way = unit([s.way[0] as number, s.way[1] as number, s.way[2] as number]);
    const reach = s.size * k * (s.leaves === 7 ? 2 : s.leaves === 5 ? 1.55 : 1);
    // It leaves in its own direction and sinks under its weight.
    const ctrl = [0, 0.35, 0.7, 1].map((t) => [from[0] + way[0] * reach * t, from[1] + way[1] * reach * t - 0.22 * reach * t * t, from[2] + way[2] * reach * t]);
    const points = smooth(ctrl, STALK_POINTS).map((p): Vec3 => [p[0], p[1], p[2]]);
    const pairs = s.leaves === 7 ? [0.28, 0.54, 0.79] : s.leaves === 5 ? [0.36, 0.7] : [0.5];
    const leaves: Leaflet[] = [];
    const add = (along: number, dir: Vec3, long: number) => {
      // Leaves turn their faces up to the light and a little to us.
      const front = unit([0.32 + 0.45 * j(), 0.52 + 0.4 * j(), 0.8 + 0.25 * j()]);
      leaves.push({ along, way: unit(dir), front, length: long * k, width: 0.33 + 0.04 * j(), bend: 0.35 + 0.45 * rng(), fold: 0.32 + 0.22 * rng(), seed: rng(), red: clamp(0.15 + 0.7 * j() * rng(), 0, 0.8) });
    };
    const tip = wayOn(points, 1);
    add(1, plus(tip, [0.1 * j(), 0.1 * j(), 0.1 * j()]), s.size * 1.02);
    for (const p of pairs) {
      const dir = wayOn(points, p);
      let out = cross(dir, [0.2, 0.55, 0.8]);
      if (size(out) < 0.2) out = [1, 0, 0];
      out = unit(out);
      for (const side of [-1, 1]) add(p, plus([dir[0] * 0.55, dir[1] * 0.55, dir[2] * 0.55], out, side), s.size * (p < 0.5 && pairs.length > 1 ? 0.72 : 0.88) * (1 + 0.08 * j()));
    }
    return { on: s.on, at, points, radius: points.map((_, i) => lerp(1.25, 0.75, i / (STALK_POINTS - 1)) * k * (l.phone ? 1.4 : 1)), young: 0.85, leaves };
  });

  const thorns: Thorn[] = [];
  const count = l.phone ? 18 : 34;
  for (let i = 0; i < count; i++) thorns.push({ on: -1, at: clamp((i + 0.5 + 0.35 * j()) / count, 0.02, 0.98), side: i * 2.1 + j(), size: (l.phone ? 13 : 15) * k * lerp(1.1, 0.62, i / count) * (1 + 0.25 * j()), hook: 0.55 + 0.35 * rng() });
  shoots.forEach((s, on) => {
    const n = s.points.length && l.shoots[on].size > 35 ? 4 : 2;
    for (let i = 0; i < n; i++) thorns.push({ on, at: 0.16 + (0.6 * (i + 0.5 * rng())) / n, side: i * 2.4 + rng() * 6, size: 8.5 * k * (1 + 0.2 * j()), hook: 0.5 });
  });
  return { stem, shoots, flowers, sprays, thorns };
}
