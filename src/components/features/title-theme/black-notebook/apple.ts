/** The apple (pure): a round that is dented at both ends and has five shoulders, bites out of it, and how it rolls. */
import { add, CORNER, cross, dot, unit, type Mesh, type Vec3 } from "../kit/mesh/mesh";

export const APPLE = 6;
export const STEM = 7;

/** How far the skin is from the middle, in the direction `down` from the stem and `round` it. */
export function skinAt(round: number, down: number): number {
  const foot = Math.PI - down;
  const low = Math.min(1, Math.max(0, (down - 1.5) / 1.3));
  const dent = 0.47 * Math.exp(-((down / 0.36) ** 2)) + 0.045 * Math.exp(-(((down - 0.62) / 0.3) ** 2)) * Math.cos(round * 2 + 0.6);
  const eye = 0.2 * Math.exp(-((foot / 0.3) ** 2));
  return 1.02 - dent - eye + 0.045 * Math.sin(down) ** 2 - 0.1 * low * low + 0.028 * Math.cos(round * 5) * low + 0.03 * Math.cos(round + 0.8) * Math.sin(down) + 0.012 * Math.sin(round * 3 + down * 2);
}

/** Its own axes: the stem is up (0, 1, 0). */
export const aim = (round: number, down: number): Vec3 => [Math.sin(down) * Math.cos(round), Math.cos(down), Math.sin(down) * Math.sin(round)];

/** Two jaws met here: middles and sizes, in radii. */
export const BITES: readonly (readonly [Vec3, number])[] = [
  [[0.1, 0.47, 1.0], 0.5],
  [[0.14, -0.04, 1.1], 0.5],
];
/** The middle of the bite, seen from the middle of the apple, and two ways across it. */
const TO_BITE = unit([0.13, 0.24, 1.0]);
const ACROSS = unit(cross([0, 1, 0], TO_BITE));
const ALONG = cross(TO_BITE, ACROSS);
/** One tooth is this broad. */
const TOOTH = 0.17;
const ragged = (a: number, b: number) => Math.sin(a * 31 + 1.3 * Math.sin(b * 23)) * 0.55 + Math.sin(a * 67 + b * 41) * 0.45;

/** How far from the middle along `d` what the bites left begins; 1e9 where they did not reach. */
export function leftAt(d: Vec3): number {
  let best = 1e9;
  const [a, b] = [dot(d, ACROSS), dot(d, ALONG)];
  BITES.forEach(([c, size], i) => {
    // Each tooth leaves its own round groove, from the skin down to where the jaws met.
    const groove = Math.sqrt(Math.max(0, 1 - (((a / TOOTH + i * 0.4 + 40) % 1) * 2 - 1) ** 2));
    const r = size - 0.04 + 0.045 * groove + 0.007 * ragged(a, b);
    const along = dot(d, c);
    const free = along * along - dot(c, c) + r * r;
    if (free > 0 && along > 0) best = Math.min(best, along - Math.sqrt(free));
  });
  return best;
}

const roundOf = (d: Vec3) => Math.atan2(d[2], d[0]);
const downOf = (d: Vec3) => Math.acos(Math.max(-1, Math.min(1, d[1])));
/** In polar places about the bite: `off` from its middle, `round` it. */
export const fromBite = (round: number, off: number): Vec3 => {
  const [c, s] = [Math.cos(off), Math.sin(off)];
  return unit([0, 1, 2].map((i) => TO_BITE[i] * c + (ACROSS[i] * Math.cos(round) + ALONG[i] * Math.sin(round)) * s) as unknown as Vec3);
};
/** So far from its middle the skin is torn. */
export function edgeAt(round: number): number {
  let [lo, hi] = [0, 1.2];
  for (let t = 1.2; t > 0; t -= 0.03) if (leftAt(fromBite(round, t)) < skinAt(roundOf(fromBite(round, t)), downOf(fromBite(round, t)))) {
    [lo, hi] = [t, t + 0.03];
    break;
  }
  for (let i = 0; i < 14; i++) {
    const t = (lo + hi) / 2;
    const d = fromBite(round, t);
    if (leftAt(d) < skinAt(roundOf(d), downOf(d))) lo = t;
    else hi = t;
  }
  return lo;
}

type Place = (u: number, v: number) => Vec3;
function sheet(mesh: Mesh, bone: number, around: number, high: number, place: Place, deep: (p: Vec3, v: number) => number, ends: number): void {
  const first = mesh.points.length / CORNER;
  const e = 0.0016;
  for (let j = 0; j <= high; j++) for (let i = 0; i <= around; i++) {
    const [u, v] = [i / around, Math.min(1 - ends, Math.max(0.0007, j / high))];
    const p = place(u, v);
    const n = cross(add(place(u + e, v), place(u - e, v), -1), add(place(u, Math.min(1, v + e)), place(u, Math.max(0, v - e)), -1));
    const m = unit(Math.hypot(...n) < 1e-12 ? p : dot(n, p) < 0 ? [-n[0], -n[1], -n[2]] : n);
    mesh.points.push(p[0], p[1], p[2], m[0], m[1], m[2], APPLE, deep(p, v), 0, 0, bone);
    if (i < around && j < high) {
      const c = first + j * (around + 1) + i;
      mesh.order.push(c, c + 1, c + around + 1, c + 1, c + around + 2, c + around + 1);
    }
  }
}

/** Radius 1. The wear of a corner is how deep the teeth went there; -1 is skin. The bitten one is made of rings about the bite, so its edge is an edge. */
export function apple(mesh: Mesh, bone: number, bitten: boolean, around: number, high: number): void {
  const skin = (d: Vec3): Vec3 => add([0, 0, 0], d, skinAt(roundOf(d), downOf(d)));
  if (!bitten) {
    sheet(mesh, bone, around, high, (u, v) => skin(aim(u * Math.PI * 2, v * Math.PI)), () => -1, 0.0007);
    return;
  }
  const edges = Array.from({ length: around }, (_, i) => edgeAt((i / around) * Math.PI * 2));
  const edge = (u: number) => {
    const t = (((u % 1) + 1) % 1) * around;
    const i = Math.floor(t);
    return edges[i % around] + (edges[(i + 1) % around] - edges[i % around]) * (t - i);
  };
  // Skin: dense at the tear, wide at the back.
  sheet(mesh, bone, around, high, (u, v) => skin(fromBite(u * Math.PI * 2, edge(u) + (Math.PI - edge(u)) * v ** 1.25)), (_, v) => -Math.min(1, 0.001 + v * 2.4), 0.0007);
  const flesh = (d: Vec3): Vec3 => add([0, 0, 0], d, Math.min(leftAt(d), skinAt(roundOf(d), downOf(d))));
  sheet(mesh, bone, around, Math.round(high * 0.7), (u, v) => flesh(fromBite(u * Math.PI * 2, edge(u) * v)), (p) => {
    const d = unit(p);
    return Math.max(0, skinAt(roundOf(d), downOf(d)) - Math.hypot(...p));
  }, 0);
}

/** Turned by `angle` about `axis` (unit), row by row. */
export function turned(axis: Vec3, angle: number): readonly [Vec3, Vec3, Vec3] {
  const [x, y, z] = axis;
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const t = 1 - c;
  return [[t * x * x + c, t * x * y - s * z, t * x * z + s * y], [t * x * y + s * z, t * y * y + c, t * y * z - s * x], [t * x * z - s * y, t * y * z + s * x, t * z * z + c]];
}
export const by = (m: readonly [Vec3, Vec3, Vec3], v: Vec3): Vec3 => [dot(m[0], v), dot(m[1], v), dot(m[2], v)];

/** Where an apple of radius `r` lies that has rolled by `way` on a plane, as the turn it has made. */
export function rolled(way: Vec3, n: Vec3, r: number): readonly [Vec3, Vec3, Vec3] {
  const far = Math.hypot(...way);
  if (far < 1e-6) return turned(n, 0);
  return turned(unit(cross(n, way)), far / r);
}

/** 4x4, column by column. */
export function matrix(axes: readonly [Vec3, Vec3, Vec3], r: number, at: Vec3): number[] {
  const [x, y, z] = axes;
  return [x[0] * r, x[1] * r, x[2] * r, 0, y[0] * r, y[1] * r, y[2] * r, 0, z[0] * r, z[1] * r, z[2] * r, 0, at[0], at[1], at[2], 1];
}
