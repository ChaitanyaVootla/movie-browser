/** The geometry, built once: one tentacle, where hundreds of them stand, the disc under them, the column. Units: crown radii, y down. Pure. */
import { createRng } from "../kit";

export interface Mesh {
  /** Interleaved floats. */
  data: Float32Array;
  index: Uint16Array;
}

/** Triangle indices of a grid of (rows + 1) x (cols + 1) points. */
export function gridIndex(rows: number, cols: number, from = 0): number[] {
  const out: number[] = [];
  const w = cols + 1;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const a = from + r * w + c;
      out.push(a, a + w, a + 1, a + 1, a + w, a + w + 1);
    }
  }
  return out;
}

/** Rings along a tentacle, packed at the rounded tip. */
const RINGS = [0, 0.12, 0.24, 0.36, 0.48, 0.6, 0.71, 0.8, 0.87, 0.92, 0.95, 0.972, 0.988, 0.997, 1];

/** (s along, angle round) per point; the shader bends it. */
export function tentacleMesh(sides: number): Mesh {
  const data: number[] = [];
  for (const s of RINGS) for (let c = 0; c <= sides; c++) data.push(s, (c / sides) * Math.PI * 2);
  return { data: new Float32Array(data), index: new Uint16Array(gridIndex(RINGS.length - 1, sides)) };
}

/** Half axes of the domed disc the tentacles grow from. */
export const DISC = { x: 0.52, y: 0.32, z: 0.44 } as const;
/** The disc is never a clean dome: slow folds round its rim. */
const fold = (az: number, polar: number): number => 1 + Math.sin(polar) ** 3 * (0.09 * Math.sin(az * 3 + 0.7) + 0.05 * Math.sin(az * 5 + 2.1));

export function discPoint(az: number, polar: number, k = 1): [number, number, number] {
  const f = fold(az, polar) * k;
  return [Math.sin(polar) * Math.cos(az) * DISC.x * f, -Math.cos(polar) * DISC.y * f, Math.sin(polar) * Math.sin(az) * DISC.z * f];
}

/** Floats per tentacle: root xyz, direction xyz, length, thickness, phase, tone. */
export const TENTACLE_FLOATS = 10;
const LOWEST = 1.92;

export function tentacleRoots(count: number, seed = 12): Float32Array {
  const rng = createRng(seed);
  const out: number[] = [];
  const golden = Math.PI * (3 - Math.sqrt(5));
  const span = 1 - Math.cos(LOWEST);
  for (let i = 0; i < count; i++) {
    const polar = Math.acos(1 - ((i + 0.5) / count) * span) + (rng() - 0.5) * 0.09;
    const az = i * golden + (rng() - 0.5) * 0.3;
    const [x, y, z] = discPoint(az, Math.max(0.02, polar));
    // Nothing behind the column or low on the far side is ever seen.
    if (z < -0.22 && polar > 1.15) continue;
    const n = [x / DISC.x ** 2, y / DISC.y ** 2, z / DISC.z ** 2];
    const l = Math.hypot(n[0], n[1], n[2]) || 1;
    const d = [n[0] / l + (rng() - 0.5) * 0.24, n[1] / l - 0.42 + (rng() - 0.5) * 0.2, n[2] / l + (rng() - 0.5) * 0.24];
    const m = Math.hypot(d[0], d[1], d[2]) || 1;
    const length = 0.5 + 0.13 * rng() + 0.08 * Math.sin(polar * 2);
    out.push(x, y, z, d[0] / m, d[1] / m, d[2] / m, length, 0.0245 + 0.005 * rng(), rng(), rng());
  }
  return new Float32Array(out);
}

/** Position + normal (6 floats) from a grid of points; normals from the neighbours. */
export function surface(rows: number, cols: number, point: (r: number, c: number) => readonly [number, number, number]): Mesh {
  const w = cols + 1;
  const p: (readonly [number, number, number])[] = [];
  for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) p.push(point(r / rows, c / cols));
  const data: number[] = [];
  const get = (r: number, c: number) => p[Math.max(0, Math.min(rows, r)) * w + Math.max(0, Math.min(cols, c))];
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const [a, b, e, f] = [get(r + 1, c), get(r - 1, c), get(r, c + 1), get(r, c - 1)];
      const u = [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
      const v = [e[0] - f[0], e[1] - f[1], e[2] - f[2]];
      const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      const l = Math.hypot(n[0], n[1], n[2]) || 1;
      const q = get(r, c);
      data.push(q[0], q[1], q[2], n[0] / l, n[1] / l, n[2] / l);
    }
  }
  return { data: new Float32Array(data), index: new Uint16Array(gridIndex(rows, cols)) };
}

/** The flesh under the tentacles. */
export const discMesh = (): Mesh => surface(14, 36, (r, c) => discPoint(c * Math.PI * 2, 0.02 + r * (LOWEST + 0.25), 0.985));

/** The smooth coloured column: a waist under the skirt, a spreading foot. */
export function columnMesh(): Mesh {
  return surface(18, 72, (r, c) => {
    const az = c * Math.PI * 2;
    const waist = 0.46 - 0.16 * Math.sin(Math.min(1, r * 1.3) * Math.PI * 0.6) + 0.12 * r ** 4;
    // Soft folds that deepen towards the foot, which grips the rock with an uneven edge.
    const ridge = 1 + 0.045 * Math.sin(az * 7 + r * 3) * r * r + 0.03 * Math.sin(az * 13 - r * 2) * r + 0.08 * Math.sin(az * 2 + 1.1);
    return [Math.cos(az) * waist * ridge, r * 0.9 + 0.035 * r ** 4 * Math.sin(az * 5), Math.sin(az) * waist * ridge * 0.86];
  });
}
