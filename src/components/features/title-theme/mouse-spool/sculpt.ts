/** Shapes the mouse out of soft lumps and skins them: a distance field, meshed once with surface nets. Pure. */
import { len, sub, type V3 } from "./vec";

/** An egg (`r` = radii, `tilt` about the side axis) that moves with `bone`. */
export interface Lump {
  at: V3;
  r: V3;
  tilt?: number;
  bone: number;
}
export interface Shape {
  /** Interleaved per vertex: position 3, normal 3, shade 1, spare 1. */
  data: Float32Array;
  index: Uint16Array;
  /** Per vertex: 4 bones, then 4 weights (0..255). */
  skin: Uint8Array;
  count: number;
}

export function lumpDistance(l: Lump, x: number, y: number, z: number): number {
  let px = x - l.at[0];
  let py = y - l.at[1];
  const pz = z - l.at[2];
  if (l.tilt) {
    const [c, s] = [Math.cos(l.tilt), Math.sin(l.tilt)];
    [px, py] = [px * c + py * s, py * c - px * s];
  }
  const [a, b, c] = l.r;
  // Plain roots: Math.hypot is many times slower and this runs a million times.
  const [ex, ey, ez] = [px / a, py / b, pz / c];
  const k0 = Math.sqrt(ex * ex + ey * ey + ez * ez);
  const [gx, gy, gz] = [ex / a, ey / b, ez / c];
  const k1 = Math.sqrt(gx * gx + gy * gy + gz * gz);
  return k1 < 1e-6 ? -Math.min(a, b, c) : (k0 * (k0 - 1)) / k1;
}
const soft = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
export function fieldAt(lumps: readonly Lump[], blend: number, x: number, y: number, z: number): number {
  let d = 1e3;
  for (const l of lumps) {
    // Far lumps change nothing; skipping them keeps the build a few ms.
    const [dx, dy, dz] = [x - l.at[0], y - l.at[1], z - l.at[2]];
    const far = Math.sqrt(dx * dx + dy * dy + dz * dz) - Math.max(l.r[0], l.r[1], l.r[2]);
    if (far > d + blend) continue;
    d = soft(d, lumpDistance(l, x, y, z), blend);
  }
  return d;
}

/** The four bones that hold a point, by how near their lumps are. */
export function weigh(lumps: readonly Lump[], p: V3, out: Uint8Array, at: number, sharp = 0.34): void {
  const by = new Map<number, number>();
  for (const l of lumps) {
    const w = Math.exp(-Math.max(0, lumpDistance(l, p[0], p[1], p[2])) * sharp);
    by.set(l.bone, Math.max(by.get(l.bone) ?? 0, w));
  }
  const top = [...by].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([b, w]): [number, number] => [b, w * w]);
  const sum = top.reduce((s, [, w]) => s + w, 0) || 1;
  let left = 255;
  for (let i = 0; i < 4; i++) {
    const [b, w] = top[i] ?? [0, 0];
    const q = Math.min(left, Math.round((w / sum) * 255));
    left -= q;
    out[at + i] = b;
    out[at + 4 + i] = q;
  }
  out[at + 4] += left;
}

/** A generator: it stops now and then, so that the page never waits for the whole of it. */
export function* sculpt(lumps: readonly Lump[], blend: number, lo: V3, hi: V3, cell: number): Generator<void, Shape, void> {
  const n = sub(hi, lo).map((s) => Math.ceil(s / cell) + 1);
  const [nx, ny, nz] = n;
  const field = new Float32Array(nx * ny * nz);
  const at = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) {
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) field[at(i, j, k)] = fieldAt(lumps, blend, lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    yield;
  }
  const slot = new Int32Array(nx * ny * nz).fill(-1);
  const pos: V3[] = [];
  const corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
  const edges: readonly (readonly [number, number])[] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        const o = at(i, j, k);
        let [sx, sy, sz, hits] = [0, 0, 0, 0];
        for (const [a, b] of edges) {
          const [fa, fb] = [field[o + corner[a]], field[o + corner[b]]];
          if (fa < 0 === fb < 0) continue;
          const t = fa / (fa - fb);
          sx += (a & 1) + ((b & 1) - (a & 1)) * t;
          sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t;
          sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t;
          hits++;
        }
        if (!hits) continue;
        slot[o] = pos.length;
        pos.push([lo[0] + (i + sx / hits) * cell, lo[1] + (j + sy / hits) * cell, lo[2] + (k + sz / hits) * cell]);
      }
  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++)
    for (let j = 1; j < ny - 1; j++)
      for (let i = 1; i < nx - 1; i++) {
        const o = at(i, j, k);
        const inside = field[o] < 0;
        const [X, Y, Z] = [1, nx, nx * ny];
        if (inside !== field[o + X] < 0) quad(slot[o - Y - Z], slot[o - Z], slot[o], slot[o - Y], !inside);
        if (inside !== field[o + Y] < 0) quad(slot[o - X - Z], slot[o - X], slot[o], slot[o - Z], !inside);
        if (inside !== field[o + Z] < 0) quad(slot[o - X - Y], slot[o - Y], slot[o], slot[o - X], !inside);
      }
  const data = new Float32Array(pos.length * 8);
  const skin = new Uint8Array(pos.length * 8);
  for (const [v, p] of pos.entries()) {
    const nrm = slope(lumps, blend, p);
    data.set([...p, ...nrm, openness(lumps, blend, p, nrm), 0], v * 8);
    weigh(lumps, p, skin, v * 8);
    if (v % 200 === 0) yield;
  }
  return { data, index: Uint16Array.from(index), skin, count: pos.length };
}

export function slope(lumps: readonly Lump[], blend: number, p: V3): V3 {
  const e = 0.35;
  const f = (x: number, y: number, z: number) => fieldAt(lumps, blend, p[0] + x, p[1] + y, p[2] + z);
  const g: V3 = [f(e, 0, 0) - f(-e, 0, 0), f(0, e, 0) - f(0, -e, 0), f(0, 0, e) - f(0, 0, -e)];
  const l = len(g) || 1;
  return [g[0] / l, g[1] / l, g[2] / l];
}
/** How open the surface lies here: 1 = free, lower in the folds between body and limbs. */
function openness(lumps: readonly Lump[], blend: number, p: V3, n: V3): number {
  let shut = 0;
  for (const [t, w] of [[1.5, 0.22], [4, 0.08], [8, 0.03]] as const) shut += Math.max(0, t - fieldAt(lumps, blend, p[0] + n[0] * t, p[1] + n[1] * t, p[2] + n[2] * t)) * w;
  return Math.max(0.15, 1 - shut);
}
