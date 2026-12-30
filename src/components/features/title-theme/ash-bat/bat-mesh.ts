/**
 * The bat as a turned piece of ash: an old thick-handled profile, spun round, then knocked about. Pure.
 * Local space: y runs along it, 0 at the knob and 1 at the end; x and z go across. All in bat lengths.
 */
import { smoothstep } from "../kit";

/** Half its thickness at `y`. */
export function batRadius(y: number): number {
  if (y <= 0 || y >= 1) return 0;
  let r = 0.0172 + 0.0026 * smoothstep(0.07, 0.36, y) + 0.0228 * smoothstep(0.33, 0.86, y);
  r += 0.0135 * Math.exp(-Math.max(y - 0.024, 0) / 0.0085);
  if (y < 0.024) r = 0.0307 * Math.sqrt(Math.max(0, 1 - Math.abs((y - 0.014) / 0.0142) ** 2.6));
  const end = Math.max(0, y - 0.958) / 0.042;
  return r * Math.sqrt(Math.max(0, 1 - end ** 3.6));
}

export interface Dent {
  /** Where round the bat (radians) and along it. */
  a: number;
  y: number;
  /** Half its width, half its length, its depth. */
  w: number;
  l: number;
  d: number;
}
/** What it has hit. */
export const DENTS: readonly Dent[] = [
  { a: 0.5, y: 0.8, w: 0.014, l: 0.024, d: 0.003 },
  { a: 0.95, y: 0.835, w: 0.008, l: 0.016, d: 0.0018 },
  { a: 1.25, y: 0.9, w: 0.013, l: 0.019, d: 0.003 },
  { a: -0.35, y: 0.875, w: 0.012, l: 0.026, d: 0.0026 },
  { a: 2.3, y: 0.76, w: 0.015, l: 0.032, d: 0.0032 },
  { a: 2.75, y: 0.84, w: 0.009, l: 0.014, d: 0.002 },
  { a: 3.4, y: 0.86, w: 0.014, l: 0.024, d: 0.0032 },
  { a: 4.2, y: 0.79, w: 0.012, l: 0.034, d: 0.0026 },
  { a: 4.7, y: 0.9, w: 0.008, l: 0.02, d: 0.0022 },
  { a: 1.75, y: 0.69, w: 0.01, l: 0.026, d: 0.0022 },
  { a: 5.2, y: 0.925, w: 0.015, l: 0.017, d: 0.0032 },
  { a: 0.1, y: 0.63, w: 0.009, l: 0.024, d: 0.0019 },
  { a: 2.9, y: 0.945, w: 0.014, l: 0.012, d: 0.0028 },
  { a: 5.7, y: 0.72, w: 0.008, l: 0.02, d: 0.0018 },
];
const TURN = Math.PI * 2;
const apart = (a: number, b: number) => ((((a - b + Math.PI) % TURN) + TURN) % TURN) - Math.PI;

/** How deep the wood is pushed in here, and how much of a dent this is (0..1). */
export function dentAt(a: number, y: number, r: number): { depth: number; share: number } {
  let depth = 0;
  let share = 0;
  for (const d of DENTS) {
    const k = 1 - ((apart(a, d.a) * r) / d.w) ** 2 - ((y - d.y) / d.l) ** 2;
    if (k <= 0) continue;
    const s = k * k * (3 - 2 * k);
    depth += d.d * s;
    share = Math.max(share, s);
  }
  return { depth, share };
}

export const AROUND = 72;
/** x y z, normal x y z, u (round) v (along the skin), dent. */
export const FLOATS = 9;

/** Rings along the bat: close together where the outline bends. */
function rings(): number[] {
  const out: number[] = [0];
  for (let i = 0; i <= 26; i++) out.push(0.0002 + 0.052 * (1 - Math.cos((Math.PI / 2) * (i / 26))));
  for (let i = 1; i <= 92; i++) out.push(0.0522 + (0.952 - 0.0522) * (i / 92));
  for (let i = 1; i <= 24; i++) out.push(0.952 + 0.0479 * Math.sin((Math.PI / 2) * (i / 24)));
  out.push(1);
  return out;
}

export interface BatMesh {
  vertices: Float32Array;
  /** From the knob to the end: the order in which it covers itself while it points at us. */
  indices: Uint16Array;
  /** The other way round. */
  away: Uint16Array;
}

export function batMesh(): BatMesh {
  const ys = rings();
  const at = (a: number, y: number): [number, number, number, number] => {
    const r = batRadius(y);
    const d = dentAt(a, y, Math.max(r, 0.004));
    const q = Math.max(0, r - d.depth);
    return [Math.cos(a) * q, y, Math.sin(a) * q, d.share];
  };
  // How far along the skin each ring is, so that the end of the barrel gets its share of the painting.
  const skin = [0];
  for (let i = 1; i < ys.length; i++) skin.push(skin[i - 1] + Math.hypot(ys[i] - ys[i - 1], batRadius(ys[i]) - batRadius(ys[i - 1])));
  const all = skin[skin.length - 1];
  const vertices = new Float32Array(ys.length * (AROUND + 1) * FLOATS);
  let k = 0;
  ys.forEach((y, j) => {
    for (let i = 0; i <= AROUND; i++) {
      const a = (i / AROUND) * TURN;
      const p = at(a, y);
      const e = 0.0016;
      const [y0, y1] = [Math.max(0.0001, y - e), Math.min(0.9999, y + e)];
      const [p0, p1, q0, q1] = [at(a - 0.05, y), at(a + 0.05, y), at(a, y0), at(a, y1)];
      const [ax, ay, az] = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
      const [bx, by, bz] = [q1[0] - q0[0], q1[1] - q0[1], q1[2] - q0[2]];
      let n: [number, number, number] = [by * az - bz * ay, bz * ax - bx * az, bx * ay - by * ax];
      const l = Math.hypot(...n);
      n = l > 1e-9 ? [n[0] / l, n[1] / l, n[2] / l] : [0, y < 0.5 ? -1 : 1, 0];
      if (n[0] * Math.cos(a) + n[2] * Math.sin(a) + (y < 0.5 ? -1 : 1) * n[1] * 0.2 < 0) n = [-n[0], -n[1], -n[2]];
      vertices.set([p[0], p[1], p[2], n[0], n[1], n[2], i / AROUND, skin[j] / all, p[3]], k);
      k += FLOATS;
    }
  });
  const indices = new Uint16Array((ys.length - 1) * AROUND * 6);
  let m = 0;
  for (let j = 0; j < ys.length - 1; j++) {
    for (let i = 0; i < AROUND; i++) {
      const p = j * (AROUND + 1) + i;
      const q = p + AROUND + 1;
      indices.set([p, q, p + 1, p + 1, q, q + 1], m);
      m += 6;
    }
  }
  const away = new Uint16Array(indices.length);
  for (let j = 0, rows = ys.length - 1, n = AROUND * 6; j < rows; j++) away.set(indices.subarray(j * n, (j + 1) * n), (rows - 1 - j) * n);
  return { vertices, indices, away };
}
