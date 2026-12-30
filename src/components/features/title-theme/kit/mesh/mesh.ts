/** Bodies for the small mesh stage (pure): tubes swept along a curve, with a radius and a material that change along it. */
export type Vec3 = readonly [number, number, number];

/** Numbers a corner has: place 3, normal 3, material and wear, along and around, bone. */
export const CORNER = 11;

export interface Mesh {
  points: number[];
  order: number[];
}

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** A smooth curve through `knots`, in `n` pieces of the same length. */
export function curve(knots: readonly Vec3[], n: number): Vec3[] {
  const fine: Vec3[] = [];
  const at = (i: number) => knots[Math.max(0, Math.min(knots.length - 1, i))];
  for (let i = 0; i < knots.length - 1; i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let k = 0; k < 12; k++) {
      const t = k / 12;
      fine.push([0, 1, 2].map((m) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * t ** 3)) as unknown as Vec3);
    }
  }
  fine.push(knots[knots.length - 1]);
  const way = [0];
  for (let i = 1; i < fine.length; i++) way.push(way[i - 1] + Math.hypot(...add(fine[i], fine[i - 1], -1)));
  const out: Vec3[] = [];
  let j = 0;
  for (let i = 0; i <= n; i++) {
    const want = (way[way.length - 1] * i) / n;
    while (j < way.length - 2 && way[j + 1] < want) j++;
    out.push(add(fine[j], add(fine[j + 1], fine[j], -1), (want - way[j]) / (way[j + 1] - way[j] || 1)));
  }
  return out;
}

export interface TubeLook {
  /** Radius at `way` (from the start) and `t` (0..1). */
  r: (way: number, t: number) => number;
  /** Material and wear there. */
  look: (way: number, t: number) => readonly [material: number, wear: number];
  around?: number;
  bone?: number;
  /** Seen from inside. */
  inside?: boolean;
  /** Oval: the second axis as a share of the first. */
  flat?: number;
}

/** Sweeps a circle along `path`; the frame does not twist. */
export function tube(mesh: Mesh, path: readonly Vec3[], { r, look, around = 14, bone = 0, inside = false, flat = 1 }: TubeLook): void {
  const first = mesh.points.length / CORNER;
  const last = path.length - 1;
  let way = 0;
  let side: Vec3 = [0, 0, 0];
  const total = path.reduce((m, p, i) => (i ? m + Math.hypot(...add(p, path[i - 1], -1)) : 0), 0);
  for (let i = 0; i <= last; i++) {
    const t = unit(add(path[Math.min(last, i + 1)], path[Math.max(0, i - 1)], -1));
    if (i === 0) side = unit(cross(t, Math.abs(t[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]));
    else {
      way += Math.hypot(...add(path[i], path[i - 1], -1));
      side = unit(add(side, t, -dot(side, t)));
    }
    const other = cross(t, side);
    const [w, e] = [way, 0.004];
    const radius = r(w, w / total);
    const steep = (r(w + e, (w + e) / total) - r(Math.max(0, w - e), Math.max(0, w - e) / total)) / (w > e ? 2 * e : e + w);
    const [material, wear] = look(w, w / total);
    for (let k = 0; k <= around; k++) {
      const a = (k / around) * Math.PI * 2;
      const out = add([side[0] * Math.cos(a), side[1] * Math.cos(a), side[2] * Math.cos(a)], other, Math.sin(a) * flat);
      const lean = add([side[0] * Math.cos(a) * flat, side[1] * Math.cos(a) * flat, side[2] * Math.cos(a) * flat], other, Math.sin(a));
      const n = unit(add(unit(lean), t, -steep));
      const s = inside ? -1 : 1;
      const p = add(path[i], out, radius);
      mesh.points.push(p[0], p[1], p[2], n[0] * s, n[1] * s, n[2] * s, material, wear, w, k / around, bone);
      if (i < last && k < around) {
        const c = first + i * (around + 1) + k;
        mesh.order.push(c, c + 1, c + around + 1, c + 1, c + around + 2, c + around + 1);
      }
    }
  }
}

/** Column-major 4x4: turned by yaw (about y), pitch (about x) and roll (about z), grown by k, moved. */
export function pose(k: number, yaw: number, pitch: number, roll: number, to: Vec3, pivot: Vec3 = [0, 0, 0]): number[] {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(yaw), Math.sin(yaw), Math.cos(pitch), Math.sin(pitch), Math.cos(roll), Math.sin(roll)];
  const turn = (p: Vec3): Vec3 => {
    const a: Vec3 = [p[0] * cy + p[2] * sy, p[1], -p[0] * sy + p[2] * cy];
    const b: Vec3 = [a[0], a[1] * cx - a[2] * sx, a[1] * sx + a[2] * cx];
    return [b[0] * cz - b[1] * sz, b[0] * sz + b[1] * cz, b[2]];
  };
  const [x, y, z] = [turn([k, 0, 0]), turn([0, k, 0]), turn([0, 0, k])];
  const q = turn([pivot[0] * k, pivot[1] * k, pivot[2] * k]);
  return [...x, 0, ...y, 0, ...z, 0, to[0] + pivot[0] * k - q[0], to[1] + pivot[1] * k - q[1], to[2] + pivot[2] * k - q[2], 1];
}
